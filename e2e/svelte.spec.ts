import { expect, type Page, test } from '@playwright/test'
import { fakePicsum } from './picsum.ts'

const shop = (page: Page) => page.getByRole('feed', { name: 'Products' })

/** Positions of the storefront's cells, by slot. */
const cells = (page: Page) =>
  shop(page)
    .locator('[data-laneflow-slot]')
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          slot: el.getAttribute('data-laneflow-slot'),
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
        }
      }),
    )

test.describe('the Svelte storefront', () => {
  test('is in the HTML before any script runs', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('svelte/')
    await expect(shop(page).getByText('Product 001', { exact: true })).toBeVisible()
    expect(await cells(page)).toHaveLength(12)
    await context.close()
  })

  test('hydrates without errors and without moving the items', async ({ browser }) => {
    const still = await browser.newContext({ javaScriptEnabled: false })
    const staticPage = await still.newPage()
    await staticPage.goto('svelte/')
    const before = await cells(staticPage)
    await still.close()

    const live = await browser.newContext()
    const page = await live.newPage()
    await fakePicsum(page)
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('svelte/')
    await expect(page.locator('astro-island').first()).not.toHaveAttribute('ssr', '')
    await page.waitForTimeout(300)
    const after = new Map((await cells(page)).map((c) => [c.slot, c]))
    expect(before).toHaveLength(12)
    let matched = 0
    for (const cell of before) {
      const a = after.get(cell.slot)
      // Server items outside the view may be unmounted by virtualization.
      if (!a) continue
      matched++
      expect(Math.abs(a.x - cell.x)).toBeLessThan(1)
      expect(Math.abs(a.y - cell.y)).toBeLessThan(1)
      expect(Math.abs(a.w - cell.w)).toBeLessThan(1)
      expect(Math.abs(a.h - cell.h)).toBeLessThan(1)
    }
    expect(matched).toBeGreaterThanOrEqual(4)
    expect(errors.filter((message) => !/picsum|Failed to load resource/i.test(message))).toEqual([])
    await live.close()
  })

  test('loads more products while scrolling until the catalog is exhausted', async ({ page }) => {
    await fakePicsum(page)
    await page.goto('svelte/')
    await expect(shop(page).getByText('Product 001', { exact: true })).toBeVisible()
    const status = page.locator('.lf-status')
    for (let i = 0; i < 40; i++) {
      await shop(page).evaluate((el) => {
        const root = el.parentElement
        if (root) root.scrollTop += 2000
      })
      await page.waitForTimeout(250)
      if ((await status.textContent())?.startsWith('All')) break
    }
    await expect(status).toHaveText('All products loaded.')
  })
})
