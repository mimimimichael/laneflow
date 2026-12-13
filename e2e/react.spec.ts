import { expect, type Page, test } from '@playwright/test'
import { fakePicsum, PICSUM_PAGES } from './picsum.ts'

const shop = (page: Page) => page.getByRole('feed', { name: /products$/ })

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

test.describe('the React storefront', () => {
  test('is in the HTML before any script runs', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('react/')
    await expect(shop(page).getByRole('link', { name: /Product 001/ })).toBeVisible()
    expect(await cells(page)).toHaveLength(12)
    await context.close()
  })

  test('hydrates without errors and without moving the items', async ({ browser }) => {
    const still = await browser.newContext({ javaScriptEnabled: false })
    const staticPage = await still.newPage()
    await staticPage.goto('react/')
    const before = await cells(staticPage)
    await still.close()

    const live = await browser.newContext()
    const page = await live.newPage()
    await fakePicsum(page)
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('react/')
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
    }
    expect(matched).toBeGreaterThanOrEqual(4)
    expect(errors).toEqual([])
    await live.close()
  })

  test('loads a category until it is exhausted', async ({ page }) => {
    await fakePicsum(page)
    await page.goto('react/')
    await page.getByRole('button', { name: 'Posters' }).click()
    await expect(page.getByRole('button', { name: 'Posters' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(shop(page)).toHaveAttribute('aria-label', 'Posters products')
    await expect(shop(page).getByRole('link', { name: /Poster 001/ })).toBeVisible()
    const status = page.locator('.shop-status')
    for (let i = 0; i < 20; i++) {
      await shop(page).evaluate((el) => {
        const root = el.parentElement
        if (root) root.scrollTop += 2000
      })
      await page.waitForTimeout(300)
      if ((await status.textContent())?.startsWith('All')) break
    }
    await expect(status).toHaveText('All 48 posters shown.')
  })
})

test.describe('the React photo stream', () => {
  test('loads pages from the API while scrolling and stops when it is empty', async ({ page }) => {
    const { requests } = await fakePicsum(page)
    await page.goto('react/')
    const feed = page.getByRole('feed', { name: 'Photos' })
    await expect(feed.getByRole('img').first()).toBeVisible()
    const status = page.locator('.photos-status')
    for (let i = 0; i < 30; i++) {
      await feed.evaluate((el) => {
        const root = el.parentElement
        if (root) root.scrollTop += 3000
      })
      await page.waitForTimeout(200)
      if ((await status.textContent())?.startsWith('All')) break
    }
    await expect(status).toHaveText(`All ${PICSUM_PAGES * 30} photos shown.`)
    // One request per page plus the empty one: StrictMode or remounts add none.
    expect(requests).toHaveLength(PICSUM_PAGES + 1)
    // Photos keep their own format.
    await feed.evaluate((el) => {
      if (el.parentElement) el.parentElement.scrollTop = 0
    })
    await expect(feed.locator('[data-laneflow-slot="0"]')).toBeVisible()
    const ratios = await feed.locator('[data-laneflow-slot]').evaluateAll((els) =>
      els.slice(0, 4).map((el) => {
        const r = el.getBoundingClientRect()
        return Math.round((r.width / r.height) * 100) / 100
      }),
    )
    expect(ratios).toEqual([1.5, 0.67, 1.33, 1])
  })

  test('does not hammer a failing API', async ({ page }) => {
    const { requests } = await fakePicsum(page, { failing: true })
    await page.goto('react/')
    await expect(page.locator('.photos-status')).toContainText('Could not load photos')
    await page.waitForTimeout(1000)
    // Without scrolling or resizing, the flow does not ask again by itself.
    expect(requests.length).toBeLessThanOrEqual(2)
  })

  test('recovers when the user retries', async ({ page }) => {
    const api = await fakePicsum(page, { failing: true })
    await page.goto('react/')
    const retry = page.getByRole('button', { name: 'Retry' })
    await retry.click()
    await expect(page.locator('.photos-status')).toContainText('Could not load photos')
    api.heal()
    await retry.click()
    await expect(page.getByRole('feed', { name: 'Photos' }).getByRole('img').first()).toBeVisible()
  })
})
