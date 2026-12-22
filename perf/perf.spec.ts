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
/** Growth of the per-frame cost from 1,000 to 100,000 items that fails the build (D20). */
const GROWTH_LIMIT = 0.25
const DRIFT_MS = Number(process.env.LANEFLOW_PERF_DRIFT_MS ?? 30_000)
const SOAK_MS = Number(process.env.LANEFLOW_PERF_SOAK_MS ?? 60_000)
/** One frame at 60 Hz, for the expected frame count. */
const FRAME = 1000 / 60
/** Main-thread rendering work per frame: script, style, layout, paint and layerization (D-P1). */
const FRAME_BUDGET_MS = 6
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
  // Start from a clean heap: the harness's own setup (the React bundle, the
  // test images) must not cause a collection during a measurement.
  await cdp.send('HeapProfiler.collectGarbage')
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

/** Trace event names that make up a frame's main-thread rendering work. */
const FRAME_WORK = new Set([
  'FunctionCall',
  'UpdateLayoutTree',
  'Layout',
  'PrePaint',
  'Paint',
  'Layerize',
  'Commit',
])

interface TraceEvent {
  name: string
  ph: string
  ts: number
  dur?: number
  /** CPU time of the thread, as opposed to the wall time in `dur`. */
  tdur?: number
  tid: number
  args?: { name?: string }
}

/** Traces the renderer's main thread while `action` runs, and returns the trace's events. */
async function trace<R>(cdp: CDPSession, categories: string, action: () => Promise<R>) {
  const events: TraceEvent[] = []
  const collect = (event: { value: Array<Record<string, unknown>> }): void => {
    events.push(...(event.value as unknown as TraceEvent[]))
  }
  cdp.on('Tracing.dataCollected', collect)
  await cdp.send('Tracing.start', { categories, transferMode: 'ReportEvents' })
  const result = await action()
  const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
  await cdp.send('Tracing.end')
  await complete
  cdp.off('Tracing.dataCollected', collect)
  const main = events.find(
    (e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain',
  )?.tid
  return { result, events: events.filter((e) => e.tid === main) }
}

const tasksOf = (events: TraceEvent[]): TraceEvent[] =>
  events.filter((e) => e.ph === 'X' && e.name === 'ThreadControllerImpl::RunTask')

/**
 * Tasks over 50 ms, by CPU time: when the machine pauses the browser, a short
 * task takes long without being one. CPU throttling counts as CPU time.
 */
const longTasksOf = (events: TraceEvent[]): number =>
  tasksOf(events).filter((task) => (task.tdur ?? 0) > 50_000).length

interface FrameTrace {
  frames: number
  /** Milliseconds of main-thread rendering work per frame, by stage and in total. */
  perFrame: Record<string, number>
  total: number
  /** Frames (display-frame windows) in which the main thread painted. */
  paintFrames: number
  /** Tasks over 50 ms. */
  longTasks: number
  /** Number of events per stage. */
  counts: Record<string, number>
}

/** Traces the renderer's main thread for `ms` and splits its rendering work per frame. */
async function traceFrames(page: Page, cdp: CDPSession, ms: number): Promise<FrameTrace> {
  const { result: intervals, events } = await trace(cdp, 'toplevel,devtools.timeline', () =>
    call<number[]>(page, 'recordFrames', ms),
  )
  const sums: Record<string, number> = {}
  const frame = median(intervals) * 1000
  const painted = new Set<number>()
  const counts: Record<string, number> = {}
  for (const e of events) {
    if (e.ph !== 'X' || !FRAME_WORK.has(e.name)) continue
    sums[e.name] = (sums[e.name] ?? 0) + (e.dur ?? 0) / 1000
    counts[e.name] = (counts[e.name] ?? 0) + 1
    if (e.name === 'Paint') painted.add(Math.floor(e.ts / frame))
  }
  const frames = intervals.length
  const perFrame = Object.fromEntries(
    Object.entries(sums).map(([name, total]) => [name, total / frames]),
  )
  const total = Object.values(perFrame).reduce((a, b) => a + b, 0)
  return {
    frames,
    perFrame,
    total,
    paintFrames: painted.size,
    longTasks: longTasksOf(events),
    counts,
  }
}

/** Main-thread busy time per second, from top-level tasks, without a frame loop of its own. */
async function busyPerSecond(cdp: CDPSession, page: Page, ms: number): Promise<number> {
  const { events } = await trace(cdp, 'toplevel,devtools.timeline', () => page.waitForTimeout(ms))
  const busy = tasksOf(events).reduce((sum, e) => sum + (e.dur ?? 0) / 1000, 0)
  return busy / (ms / 1000)
}

interface Round {
  intervals: number[]
  /** Missed frames in which the main thread was at work, see `measureRound`. */
  dropped: number
  /** Missed frames in which the main thread hardly ran: the machine paused the browser. */
  stalls: number
  longTasks: number
}

/**
 * One round of motion, recorded by the harness's `recordFrames`. A frame is
 * missed when the interval to the next one is over 1.5 display frames; the
 * frame length is measured, so 50, 60, 120 and 144 Hz are judged alike. If the
 * main thread used less than half a frame of CPU time between the two, it had
 * time to spare and did not cause the miss.
 */
async function measureRound(cdp: CDPSession, record: () => Promise<number[]>): Promise<Round> {
  const { result: intervals, events } = await trace(cdp, 'toplevel,blink.user_timing', record)
  const frame = median(intervals)
  const marks = events
    .filter((e) => e.name === 'laneflow-frame')
    .map((e) => e.ts)
    .sort((a, b) => a - b)
  expect(marks.length).toBe(intervals.length + 1)
  const tasks = tasksOf(events)
  expect(tasks.length).toBeGreaterThan(0)
  /** CPU time of the main thread between two frames, in milliseconds. */
  const cpuTime = (index: number): number => {
    const start = marks[index] as number
    const end = marks[index + 1] as number
    let sum = 0
    for (const { ts, dur = 0, tdur = 0 } of tasks) {
      const overlap = Math.min(end, ts + dur) - Math.max(start, ts)
      if (overlap > 0) sum += (tdur * overlap) / dur
    }
    return sum / 1000
  }
  const missed = intervals.flatMap((interval, i) => (interval > frame * 1.5 ? [cpuTime(i)] : []))
  const dropped = missed.filter((cpu) => cpu >= frame / 2).length
  return {
    intervals,
    dropped,
    stalls: missed.length - dropped,
    // Without the mount before the first frame.
    longTasks: longTasksOf(events.filter((e) => e.ts > (marks[0] as number))),
  }
}

/**
 * Measures motion once, and again when a frame was dropped or a long task ran,
 * until three rounds agree. Now and then everything due at once lands in one
 * frame, about one in tens of thousands. What laneflow does wrong comes back,
 * so the budget applies to the median round. `inBudget` tells whether the times
 * a round collects are within their limit; if not, three rounds are measured, as
 * five appends are few on a busy machine. All of them count.
 */
async function measureMotion(
  cdp: CDPSession,
  recordRound: () => Promise<number[]>,
  inBudget = () => true,
) {
  const rounds: Round[] = []
  let decided = false
  do {
    rounds.push(await measureRound(cdp, recordRound))
    const failed = rounds.filter((round) => round.dropped || round.longTasks).length
    const clean = rounds.length - failed
    decided = failed === 3 || clean === 3 || (failed === 0 && inBudget())
  } while (!decided)
  const intervals = rounds.flatMap((round) => round.intervals)
  const stalls = rounds.reduce((sum, round) => sum + round.stalls, 0)
  // Pauses are rare. Steady ones would mean that laneflow overloads the compositor.
  expect(stalls).toBeLessThan(intervals.length * 0.01)
  return {
    intervals,
    dropped: median(rounds.map((round) => round.dropped)),
    longTasks: median(rounds.map((round) => round.longTasks)),
    /** Dropped frames of each round, for the results. */
    rounds: rounds.map((round) => round.dropped).join(', '),
    stalls,
    count: rounds.length,
  }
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
    test('the compositor engine needs less than half the main-thread time of the frame engine', async ({
      page,
    }) => {
      const cdp = await open(page)
      const busy: Record<string, number> = {}
      for (const engine of ['frame', 'compositor'] as const) {
        await call(page, 'mount', {
          count: 600,
          ...setup,
          drift: { ...setup.drift, engine },
          loop: true,
          tiles: 'image',
        })
        await page.waitForTimeout(1500)
        busy[engine] = await busyPerSecond(cdp, page, 5000)
      }
      record(`${name}: main-thread time while drifting`, {
        frameEngineMsPerSecond: round(busy.frame as number, 1),
        compositorEngineMsPerSecond: round(busy.compositor as number, 1),
      })
      expect(busy.compositor).toBeLessThan((busy.frame as number) / 2)
    })

    test('five drifting lanes with 10,000 items drop no frame and run no long task', async ({
      page,
    }) => {
      const cdp = await open(page)
      await call(page, 'mount', { count: 10_000, ...setup })
      await page.waitForTimeout(500)
      const motion = await measureMotion(cdp, () => call(page, 'recordFrames', DRIFT_MS))
      record(`${name}: smooth motion`, {
        frames: motion.intervals.length,
        frameMs: round(median(motion.intervals), 2),
        'dropped (per round)': motion.rounds,
        'machine pauses': motion.stalls,
        longTasks: motion.longTasks,
        worstFrameMs: round(Math.max(...motion.intervals), 1),
      })
      expect(motion.intervals.length).toBeGreaterThan((DRIFT_MS / FRAME) * motion.count * 0.9)
      expect(motion.longTasks).toBe(0)
      expect(motion.dropped).toBe(0)
    })

    for (const binding of ['core', 'react'] as const) {
      test(`${binding}: image tiles stay within the full frame budget and are not repainted while moving`, async ({
        page,
      }) => {
        const cdp = await open(page)
        await call(page, 'mount', { count: 10_000, ...setup, tiles: 'image', binding })
        await page.waitForTimeout(1000)
        await call(page, 'takeRenderFrames')
        const trace = await traceFrames(page, cdp, 5000)
        const renderFrames = await call<number>(page, 'takeRenderFrames')
        record(`${name}: full frame (${binding}, image tiles)`, {
          frames: trace.frames,
          'mainThreadMsPerFrame (total)': round(trace.total, 2),
          ...Object.fromEntries(
            Object.entries(trace.perFrame).map(([stage, value]) => [`${stage}Ms`, round(value, 2)]),
          ),
          paintFrames: trace.paintFrames,
          framesWithNewCells: renderFrames,
          longTasks: trace.longTasks,
        })
        expect(trace.total).toBeLessThan(FRAME_BUDGET_MS)
        // Moving a cell does not repaint it: paints come from new cells and
        // images that finish decoding, in a small share of frames.
        expect(trace.paintFrames).toBeLessThan(trace.frames * 0.15)
        expect(trace.longTasks).toBe(0)
      })
    }

    test('impressions and page scrolling force no style or layout work in drift frames', async ({
      page,
    }) => {
      const cdp = await open(page)
      for (const variant of [
        { impressions: true, scroller: 'self' },
        { impressions: true, scroller: 'window' },
      ]) {
        await call(page, 'mount', { count: 10_000, ...setup, ...variant })
        await page.waitForTimeout(500)
        const trace = await traceFrames(page, cdp, 3000)
        const styles = trace.counts.UpdateLayoutTree ?? 0
        const layouts = trace.counts.Layout ?? 0
        record(`${name}: no forced style or layout (${variant.scroller}, impressions)`, {
          frames: trace.frames,
          styleRecalcs: styles,
          layouts,
          'mainThreadMsPerFrame (total)': round(trace.total, 2),
        })
        // One style recalculation per frame, by the browser's own pipeline;
        // a read after a write in the frame would force a second one.
        expect(styles).toBeLessThan(trace.frames * 1.2)
        // Layout runs when cells mount, not in every frame.
        expect(layouts).toBeLessThan(trace.frames * 0.25)
      }
    })

    test('react: appending 1,000 items while drifting takes under 16 ms and drops no frame', async ({
      page,
    }) => {
      const cdp = await open(page)
      const times: number[] = []
      const motion = await measureMotion(
        cdp,
        async () => {
          await call(page, 'mount', {
            count: 10_000,
            ...setup,
            exhausted: false,
            tiles: 'image',
            binding: 'react',
          })
          await page.waitForTimeout(500)
          const frames = call<number[]>(page, 'recordFrames', 6000)
          for (let run = 0; run < 5; run++) {
            await page.waitForTimeout(1000)
            times.push(await call<number>(page, 'append', 1000))
          }
          return frames
        },
        () => median(times) < 16,
      )
      record(`${name}: append (react)`, {
        'appendMs (median)': round(median(times), 2),
        'appendMs (max)': round(Math.max(...times), 2),
        'dropped (per round)': motion.rounds,
        'machine pauses': motion.stalls,
      })
      expect(median(times)).toBeLessThan(16)
      expect(motion.dropped).toBe(0)
    })

    test('a click during drift gets its next frame within 100 ms', async ({ page }) => {
      await open(page)
      await call(page, 'mount', { count: 10_000, ...setup, tiles: 'image' })
      await page.waitForTimeout(1000)
      await call(page, 'observeInteractions')
      const latencies: number[] = []
      for (let i = 0; i < 10; i++) {
        await page.mouse.click(200 + i * 80, 300 + (i % 3) * 120)
        await page.waitForTimeout(400)
      }
      latencies.push(...(await call<number[]>(page, 'takeInteractions')))
      const worst = Math.max(...latencies)
      record(`${name}: input`, {
        interactions: latencies.length,
        'latencyMs (median)': round(median(latencies), 1),
        'latencyMs (max)': round(worst, 1),
      })
      expect(latencies.length).toBeGreaterThanOrEqual(10)
      expect(worst).toBeLessThan(100)
    })

    test('per-frame cost does not grow from 1,000 to 100,000 items', async ({ page }) => {
      const cdp = await open(page)
      const perFrame: Record<number, number[]> = { 1000: [], 100000: [] }
      const measure = async (count: number): Promise<number> => {
        // The frame engine does this work every frame; the compositor engine
        // only twice a second, too rarely to compare per frame.
        await call(page, 'mount', { count, ...setup, drift: { ...setup.drift, engine: 'frame' } })
        await page.waitForTimeout(300)
        const before = await scriptTime(cdp)
        const frames = await call<number[]>(page, 'recordFrames', 2000)
        return ((await scriptTime(cdp)) - before) / frames.length
      }
      // Warm up the JIT with both sizes, then measure in ABBA order, so a
      // trend in machine load or optimization hits both sizes alike.
      await measure(1000)
      await measure(100_000)
      let small = 0
      let large = 0
      let difference = 0
      let runs = 0
      // A busy runner can push the median of eight runs over the limit. Then
      // measure up to three times as many; every run counts, so a cost that
      // really grows still fails.
      do {
        for (const end = runs + 8; runs < end; runs++) {
          const order = runs % 2 ? [100_000, 1000] : [1000, 100_000]
          for (const count of order) perFrame[count]?.push(await measure(count))
        }
        small = median(perFrame[1000] ?? [])
        large = median(perFrame[100_000] ?? [])
        // Growth is what the budget limits; a larger list costing less is noise.
        difference = (large - small) / small
      } while (difference >= GROWTH_LIMIT && runs < 24)
      record(`${name}: per-frame cost`, {
        'scriptMsPerFrame (1,000 items)': round(small),
        'scriptMsPerFrame (100,000 items)': round(large),
        difference: `${(difference * 100).toFixed(1)}%`,
        runs,
      })
      // The target is 10 %. Identical runs of one size differ by up to 20 % on
      // shared machines, so the build fails at 25 %: that still catches any
      // cost that grows with the item count (100x more items) — see D20.
      expect(difference).toBeLessThan(GROWTH_LIMIT)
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
      const cdp = await open(page)
      const times: number[] = []
      const motion = await measureMotion(
        cdp,
        async () => {
          await call(page, 'mount', { count: 10_000, ...setup, exhausted: false })
          await page.waitForTimeout(500)
          const frames = call<number[]>(page, 'recordFrames', 6000)
          for (let run = 0; run < 5; run++) {
            await page.waitForTimeout(1000)
            times.push(await call<number>(page, 'append', 1000))
          }
          return frames
        },
        () => median(times) < 8,
      )
      record(`${name}: append`, {
        'appendMs (median)': round(median(times), 2),
        'appendMs (max)': round(Math.max(...times), 2),
        'dropped (per round)': motion.rounds,
        'machine pauses': motion.stalls,
      })
      expect(median(times)).toBeLessThan(8)
      expect(motion.dropped).toBe(0)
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
      const counters = async () => {
        const c = await cdp.send('Memory.getDOMCounters')
        return { nodes: c.nodes, listeners: c.jsEventListeners }
      }
      await page.waitForTimeout(Math.min(5000, SOAK_MS / 10))
      const samples = [await heap()]
      const dom = [await counters()]
      for (let i = 0; i < 9; i++) {
        await page.waitForTimeout(SOAK_MS / 10)
        samples.push(await heap())
        dom.push(await counters())
      }
      const start = samples[0] as number
      const end = median(samples.slice(-3))
      record(`${name}: soak`, {
        'heapMB (start)': round(start, 2),
        'heapMB (end)': round(end, 2),
        'heapMB (max)': round(Math.max(...samples), 2),
        pixelsDrifted: Math.round(speed * (SOAK_MS / 1000 + Math.min(5, SOAK_MS / 10000))),
        mountedCells: await call<number>(page, 'mountedCells'),
        'domNodes (start)': dom[0]?.nodes ?? 0,
        'domNodes (max)': Math.max(...dom.map((d) => d.nodes)),
        'listeners (start)': dom[0]?.listeners ?? 0,
        'listeners (max)': Math.max(...dom.map((d) => d.listeners)),
      })
      // Normal fluctuation: up to 1 MB or 10 %, whichever is larger.
      expect(end - start).toBeLessThan(Math.max(1, start * 0.1))
      // Nodes vary with the cells in view, and removed cells count until the
      // next collection, so one sample says little: compare the median of the
      // last three with the median of the first three. Listeners must not grow at all.
      const nodes = dom.map((d) => d.nodes)
      expect(median(nodes.slice(-3))).toBeLessThan(median(nodes.slice(0, 3)) * 1.5 + 50)
      const listeners = dom.map((d) => d.listeners)
      expect(Math.max(...listeners)).toBeLessThanOrEqual(listeners[0] as number)
    })
  })
}
