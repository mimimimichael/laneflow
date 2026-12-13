import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type CDPSession, expect, type Page, test } from '@playwright/test'

/** Calibration target: 56.9 ms on the GitHub runner of the first CI run, times 4 (see D21). */
const CALIBRATION_TARGET_MS = 228

/**
 * Performance budgets from the `performance` spec, measured in Chromium with
 * 4x CPU throttling (design decision D13). Every scenario runs for both
 * placements: `balanced` (lanes drift together) and `round-robin` (lanes
 * drift at different speeds, here in opposite directions).
 */

/**
 * Time of the calibration benchmark on the reference machine, in
 * milliseconds. Each run throttles the CPU so the benchmark takes this long,
 * whatever CPU the runner has (D21). Unset, the suite falls back to 4x
 * throttling and prints the unthrottled time, so the target can be set from
 * a run on reference hardware: target = printed time x wanted slowdown.
 */
const TARGET_MS = Number(process.env.LANEFLOW_PERF_TARGET_MS ?? CALIBRATION_TARGET_MS) || undefined
const FALLBACK_THROTTLING = 4
const DRIFT_MS = Number(process.env.LANEFLOW_PERF_DRIFT_MS ?? 30_000)
const SOAK_MS = Number(process.env.LANEFLOW_PERF_SOAK_MS ?? 60_000)
/** One frame at 60 Hz, and the interval above which a frame counts as dropped. */
const FRAME = 1000 / 60
const DROPPED = FRAME * 1.5
/** Identifies this run in the results file; set by the config for all workers. */
const RUN = process.env.LANEFLOW_PERF_RUN ?? 'local'

const placements = {
  balanced: { placement: 'balanced', drift: { speed: 60 } },
  'round-robin': { placement: 'round-robin', drift: { speed: 60, lanes: [1, -1, 1, -1, 1] } },
} as const

const RESULTS = process.env.LANEFLOW_PERF_RESULTS ?? join(import.meta.dirname, 'results.json')

/**
 * Adds a scenario's numbers to the results file. Tests may run in separate
 * workers, so the file is read and written on every call.
 */
function record(scenario: string, values: Record<string, number | string>): void {
  const previous = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, 'utf8')) : undefined
  const fresh = !previous || previous.meta?.run !== RUN
  const meta = {
    run: RUN,
    date: new Date().toISOString().slice(0, 10),
    throttling: throttling ? Number(throttling.rate.toFixed(2)) : FALLBACK_THROTTLING,
    calibrationBaselineMs: throttling ? Number(throttling.baselineMs.toFixed(1)) : undefined,
    calibrationTargetMs: TARGET_MS,
    driftMs: DRIFT_MS,
    soakMs: SOAK_MS,
    environment: process.env.CI ? 'GitHub Actions, ubuntu-latest' : 'local',
  }
  const results = fresh ? {} : previous.results
  results[scenario] = values
  writeFileSync(RESULTS, `${JSON.stringify({ meta, results }, null, 2)}\n`)
}

let throttling: { rate: number; baselineMs: number } | undefined

/** Measures the runner once per worker and derives the throttling rate. */
async function calibrate(page: Page, cdp: CDPSession): Promise<number> {
  if (throttling) return throttling.rate
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  const times: number[] = []
  for (let run = 0; run < 7; run++)
    times.push((await call<{ time: number }>(page, 'benchmark')).time)
  const baselineMs = median(times.slice(2))
  const rate = TARGET_MS ? Math.min(20, Math.max(1, TARGET_MS / baselineMs)) : FALLBACK_THROTTLING
  throttling = { rate, baselineMs }
  console.log(
    `[perf] calibration benchmark ${baselineMs.toFixed(1)} ms unthrottled; throttling ${rate.toFixed(2)}x` +
      (TARGET_MS ? ` to reach ${TARGET_MS} ms` : ' (fallback, no target set)'),
  )
  return rate
}

async function open(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page)
  await page.goto('perf/harness.html')
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true)
  const rate = await calibrate(page, cdp)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  await cdp.send('Performance.enable')
  return cdp
}

const call = <R>(page: Page, name: string, arg?: unknown): Promise<R> =>
  page.evaluate(
    ([n, a]) => (window as unknown as Record<string, (arg: unknown) => unknown>)[n as string]?.(a),
    [name, arg] as const,
  ) as Promise<R>

async function scriptTime(cdp: CDPSession): Promise<number> {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return (metrics.find((m) => m.name === 'ScriptDuration')?.value ?? 0) * 1000
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}
const round = (value: number, digits = 3): number => Number(value.toFixed(digits))

for (const [name, setup] of Object.entries(placements)) {
  test.describe(`${name} placement`, () => {
    test('five drifting lanes with 10,000 items drop no frame and run no long task', async ({
      page,
    }) => {
      await open(page)
      await call(page, 'mount', { count: 10_000, ...setup })
      await page.waitForTimeout(500)
      await call(page, 'takeLongTasks')
      const intervals = await call<number[]>(page, 'recordFrames', DRIFT_MS)
      const longTasks = await call<number[]>(page, 'takeLongTasks')
      const dropped = intervals.filter((interval) => interval > DROPPED).length
      record(`${name}: smooth motion`, {
        frames: intervals.length,
        dropped,
        longTasks: longTasks.length,
        worstFrameMs: round(Math.max(...intervals), 1),
      })
      expect(intervals.length).toBeGreaterThan((DRIFT_MS / FRAME) * 0.9)
      expect(longTasks).toEqual([])
      expect(dropped).toBe(0)
    })

    test('per-frame cost does not grow from 1,000 to 100,000 items', async ({ page }) => {
      const cdp = await open(page)
      const perFrame: Record<number, number[]> = { 1000: [], 100000: [] }
      const measure = async (count: number): Promise<number> => {
        await call(page, 'mount', { count, ...setup })
        await page.waitForTimeout(300)
        const before = await scriptTime(cdp)
        const frames = await call<number[]>(page, 'recordFrames', 2000)
        return ((await scriptTime(cdp)) - before) / frames.length
      }
      // Warm up the JIT with both sizes, then measure in ABBA order, so a
      // trend in machine load or optimization hits both sizes alike.
      await measure(1000)
      await measure(100_000)
      for (let run = 0; run < 8; run++) {
        const order = run % 2 ? [100_000, 1000] : [1000, 100_000]
        for (const count of order) perFrame[count]?.push(await measure(count))
      }
      const small = median(perFrame[1000] ?? [])
      const large = median(perFrame[100_000] ?? [])
      // Growth is what the budget limits; a larger list costing less is noise.
      const difference = (large - small) / small
      record(`${name}: per-frame cost`, {
        'scriptMsPerFrame (1,000 items)': round(small),
        'scriptMsPerFrame (100,000 items)': round(large),
        difference: `${(difference * 100).toFixed(1)}%`,
      })
      // The target is 10 %. Identical runs of one size differ by up to 20 % on
      // shared machines, so the build fails at 25 %: that still catches any
      // cost that grows with the item count (100x more items) — see D20.
      expect(difference).toBeLessThan(0.25)
      // And in absolute terms: a small share of the 16.7 ms frame (D20).
      expect(Math.max(small, large)).toBeLessThan(2)
    })

    test('the first screen of 100,000 items takes under 4 ms of layout work', async ({ page }) => {
      await open(page)
      const times: number[] = []
      await call(page, 'layoutFirstScreen', { count: 100_000, placement: setup.placement })
      for (let run = 0; run < 7; run++) {
        const { time } = await call<{ time: number }>(page, 'layoutFirstScreen', {
          count: 100_000,
          placement: setup.placement,
        })
        times.push(time)
      }
      const mounts: number[] = []
      for (let run = 0; run < 3; run++) {
        mounts.push(
          (await call<{ total: number }>(page, 'mount', { count: 100_000, ...setup })).total,
        )
      }
      record(`${name}: first screen`, {
        'layoutMs (median)': round(median(times), 2),
        'createLaneFlowMs (median, informational)': round(median(mounts), 2),
      })
      expect(median(times)).toBeLessThan(4)
    })

    test('appending 1,000 items while drifting takes under 8 ms and drops no frame', async ({
      page,
    }) => {
      await open(page)
      await call(page, 'mount', { count: 10_000, ...setup, exhausted: false })
      await page.waitForTimeout(500)
      const times: number[] = []
      const frames = call<number[]>(page, 'recordFrames', 6000)
      for (let run = 0; run < 5; run++) {
        await page.waitForTimeout(1000)
        times.push(await call<number>(page, 'append', 1000))
      }
      const intervals = await frames
      const dropped = intervals.filter((interval) => interval > DROPPED).length
      record(`${name}: append`, {
        'appendMs (median)': round(median(times), 2),
        'appendMs (max)': round(Math.max(...times), 2),
        dropped,
      })
      expect(median(times)).toBeLessThan(8)
      expect(dropped).toBe(0)
    })

    test('memory stays flat over an accelerated week of looping drift', async ({ page }) => {
      const cdp = await open(page)
      // A week at 60 px/s, compressed into SOAK_MS.
      const week = 60 * 60 * 60 * 24 * 7
      const speed = week / (SOAK_MS / 1000)
      const drift = { ...setup.drift, speed }
      await call(page, 'mount', { count: 500, ...setup, drift, loop: true })
      const heap = async (): Promise<number> => {
        await cdp.send('HeapProfiler.collectGarbage')
        return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1024 / 1024
      }
      await page.waitForTimeout(Math.min(5000, SOAK_MS / 10))
      const samples = [await heap()]
      for (let i = 0; i < 9; i++) {
        await page.waitForTimeout(SOAK_MS / 10)
        samples.push(await heap())
      }
      const start = samples[0] as number
      const end = median(samples.slice(-3))
      record(`${name}: soak`, {
        'heapMB (start)': round(start, 2),
        'heapMB (end)': round(end, 2),
        'heapMB (max)': round(Math.max(...samples), 2),
        pixelsDrifted: Math.round(speed * (SOAK_MS / 1000 + Math.min(5, SOAK_MS / 10000))),
        mountedCells: await call<number>(page, 'mountedCells'),
      })
      // Normal fluctuation: up to 1 MB or 10 %, whichever is larger.
      expect(end - start).toBeLessThan(Math.max(1, start * 0.1))
    })
  })
}
