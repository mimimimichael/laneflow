import { expect, test } from '@playwright/test'

test('the concepts page renders the vocabulary', async ({ page }) => {
  await page.goto('concepts/')
  await expect(page.getByRole('heading', { level: 1, name: 'Concepts' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'extra', exact: true })).toBeVisible()
})

test('the layout page shows the tested computeLayout example', async ({ page }) => {
  await page.goto('layout/')
  await expect(page.getByRole('heading', { level: 1, name: 'Layout' })).toBeVisible()
  await expect(page.getByText('getKey: (product) => product.sku')).toBeVisible()
})

test('the looping page explains slots and limits', async ({ page }) => {
  await page.goto('looping/')
  await expect(page.getByRole('heading', { level: 1, name: 'Looping' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Limits' })).toBeVisible()
})

test.describe('the runtime page demo', () => {
  test('renders a virtualized flow with plain JavaScript', async ({ page }) => {
    await page.goto('runtime/')
    const demo = page.getByRole('region', { name: 'Vertical product flow' })
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
    const rendered = await demo.locator('.lf-tile').count()
    expect(rendered).toBeGreaterThan(4)
    expect(rendered).toBeLessThan(60)
  })

  test('loads more items and then loops endlessly', async ({ page }) => {
    await page.goto('runtime/')
    const demo = page.getByRole('region', { name: 'Vertical product flow' })
    const scroller = demo.locator('.flow')
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
    const status = page.locator('laneflow-demo').first().locator('.lf-status')
    for (let i = 0; i < 40; i++) {
      await scroller.evaluate((el) => {
        el.scrollTop += 3000
      })
      await page.waitForTimeout(120)
      if ((await status.textContent())?.includes('looping')) break
    }
    await expect(status).toContainText('now looping endlessly')
    // Far beyond the 240 items, products keep coming.
    await scroller.evaluate((el) => {
      el.scrollTop += 40_000
    })
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
  })

  test('scrolls horizontal lanes with the mouse wheel when the page cannot', async ({ page }) => {
    await page.goto('runtime/')
    const demo = page.getByRole('region', { name: 'Horizontal product flow' })
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
    const scroller = demo.locator('.flow')
    // The docs page itself scrolls vertically, so in auto mode the wheel goes to the page.
    await demo.hover()
    const before = await scroller.evaluate((el) => el.scrollLeft)
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(200)
    expect(await scroller.evaluate((el) => el.scrollLeft)).toBe(before)
  })
})
