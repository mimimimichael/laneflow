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

test.describe('the plain JavaScript demos', () => {
  test('renders a virtualized flow with plain JavaScript', async ({ page }) => {
    await page.goto('js/')
    const demo = page.getByRole('region', { name: 'Vertical product flow' })
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
    const rendered = await demo.locator('.lf-tile').count()
    expect(rendered).toBeGreaterThan(4)
    expect(rendered).toBeLessThan(60)
  })

  test('loads more items and then loops endlessly', async ({ page }) => {
    await page.goto('js/')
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
    await page.goto('js/guide/')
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

test.describe('the drift page demo', () => {
  test('drifts lanes in opposite directions and pauses with the button', async ({ page }) => {
    await page.goto('drift/')
    const demo = page.getByRole('region', {
      name: 'Signage flow with lanes drifting in opposite directions',
    })
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
    const lanes = () =>
      demo.locator('.flow > div > div').evaluateAll((cells) =>
        cells.map((cell) => ({
          text: cell.textContent?.trim() ?? '',
          left: Math.round(cell.getBoundingClientRect().left),
          top: cell.getBoundingClientRect().top,
        })),
      )
    const before = await lanes()
    await page.waitForTimeout(800)
    const after = await lanes()
    const moved = new Map<number, number>()
    for (const cell of after) {
      const prev = before.find((b) => b.text === cell.text && b.left === cell.left)
      if (prev) moved.set(cell.left, cell.top - prev.top)
    }
    const directions = new Set([...moved.values()].map(Math.sign))
    expect(directions).toEqual(new Set([-1, 1]))

    await page.getByRole('button', { name: 'Pause motion' }).click()
    await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible()
    await page.mouse.move(0, 0)
    const paused = await lanes()
    await page.waitForTimeout(600)
    expect(await lanes()).toEqual(paused)
  })
})

test.describe('the tools page demo', () => {
  test('counts impressions, jumps to a product and toggles the debug overlay', async ({ page }) => {
    await page.goto('tools/')
    const demo = page.getByRole('region', { name: 'Product flow with debugging tools' })
    await expect(demo.locator('.lf-tile').first()).toBeVisible()
    await expect(page.locator('.lf-impressions')).not.toHaveText('0 impressions', { timeout: 3000 })

    await page.getByRole('button', { name: 'Jump to product 40' }).click()
    await expect(demo.getByText('Product 040', { exact: true })).toBeInViewport({ timeout: 3000 })

    const overlay = demo.locator('[data-laneflow-debug]')
    await expect(overlay).toHaveCount(0)
    await page.getByRole('button', { name: 'Debug overlay' }).click()
    await expect(overlay).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Debug overlay' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.getByRole('button', { name: 'Debug overlay' }).click()
    await expect(overlay).toHaveCount(0)
  })
})

test.describe('the server rendering page', () => {
  const tiles = async (page: import('@playwright/test').Page) =>
    page
      .getByRole('region', { name: 'Server-rendered product flow' })
      .locator('[data-laneflow-slot]')
      .evaluateAll((cells) =>
        cells.map((cell) => {
          const r = cell.getBoundingClientRect()
          return {
            slot: (cell as HTMLElement).dataset.laneflowSlot,
            x: r.x,
            y: r.y,
            w: r.width,
            h: r.height,
          }
        }),
      )

  test('shows the first items laid out in lanes without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('server-rendering/')
    const cells = await tiles(page)
    expect(cells).toHaveLength(16)
    await expect(page.getByText('Product 001')).toBeVisible()
    const lanes = new Set(cells.map((c) => Math.round(c.x)))
    expect(lanes.size).toBeGreaterThanOrEqual(2)
    for (const a of cells) {
      expect(a.w).toBeGreaterThan(50)
      for (const b of cells) {
        if (a === b) continue
        const overlap =
          a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1
        expect(overlap).toBe(false)
      }
    }
    await context.close()
  })

  test('takes over without moving the server-rendered items', async ({ browser }) => {
    const still = await browser.newContext({ javaScriptEnabled: false })
    const staticPage = await still.newPage()
    await staticPage.goto('server-rendering/')
    const before = await tiles(staticPage)
    await still.close()

    const live = await browser.newContext()
    const page = await live.newPage()
    await page.goto('server-rendering/')
    await page.waitForTimeout(300)
    const after = new Map((await tiles(page)).map((c) => [c.slot, c]))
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
    await live.close()
  })
})

test('old page addresses redirect to their new place', async ({ page }) => {
  await page.goto('runtime/')
  await expect(page).toHaveURL(/\/js\/guide\/$/)
})

test.describe('the framework picker', () => {
  test('shows only the current track on a framework page and leads to the same page in another framework', async ({
    page,
  }) => {
    await page.goto('react/guide/')
    const sidebar = page.locator('#starlight__sidebar')
    const picker = sidebar.getByLabel('Framework')
    await expect(picker).toHaveValue('react')
    await expect(sidebar.getByRole('link', { name: 'Guide' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(sidebar.getByRole('link', { name: 'Quick start' })).toHaveCount(1)
    await expect(sidebar.getByText('Plain JavaScript', { exact: true })).toBeHidden()
    // Previous and next stay within the track.
    await expect(page.locator('.pagination-links a[rel="next"]')).toHaveAttribute(
      'href',
      /\/react\/api\/$/,
    )

    await picker.selectOption('vue')
    await expect(page).toHaveURL(/\/vue\/guide\/$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Vue guide' })).toBeVisible()
  })

  test('remembers the framework on shared pages and keeps it in sync with the framework tabs', async ({
    page,
  }) => {
    await page.goto('vue/')
    await page.goto('drift/')
    const sidebar = page.locator('#starlight__sidebar')
    const picker = sidebar.getByLabel('Framework')
    await expect(picker).toHaveValue('vue')
    await expect(sidebar.getByRole('link', { name: 'Quick start' })).toHaveAttribute(
      'href',
      /\/vue\/$/,
    )
    await expect(page.getByRole('tab', { name: 'Vue' }).first()).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await picker.selectOption('web-component')
    await expect(page).toHaveURL(/\/drift\/$/)
    await expect(sidebar.getByRole('link', { name: 'Quick start' })).toHaveAttribute(
      'href',
      /\/web-component\/$/,
    )
    await expect(page.getByRole('tab', { name: 'Web Component' }).first()).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await page.getByRole('tab', { name: 'React' }).first().click()
    await expect(picker).toHaveValue('react')
    await expect(sidebar.getByRole('link', { name: 'Quick start' })).toHaveAttribute(
      'href',
      /\/react\/$/,
    )

    await page.goto('layout/')
    await expect(page.locator('#starlight__sidebar').getByLabel('Framework')).toHaveValue('react')
  })
})

test.describe('the hover panel demo', () => {
  const boxes = (page: import('@playwright/test').Page) =>
    page.locator('laneflow-hover-demo [data-laneflow-slot]').evaluateAll((cells) =>
      cells.map((cell) => {
        const r = cell.getBoundingClientRect()
        return [cell.getAttribute('data-laneflow-slot'), r.x, r.y, r.width, r.height].join()
      }),
    )

  test('grows a tile over its neighbours without moving any item', async ({ page }) => {
    await page.goto('demos/hover-panels/')
    const demo = page.getByRole('region', { name: 'Products with hover panels' })
    const cell = demo.locator('[data-laneflow-slot="1"]')
    await expect(cell.locator('.tile')).toBeVisible()
    const before = await boxes(page)
    const closed = await cell.locator('.tile').boundingBox()
    await cell.hover()
    await expect(cell.getByRole('button', { name: 'Add to bag' })).toBeVisible()
    const opened = await cell.locator('.tile').boundingBox()
    expect(opened?.width).toBeGreaterThan((closed?.width ?? 0) * 1.3)
    // The panel stays inside the flow.
    const frame = await demo.boundingBox()
    expect(opened?.x).toBeGreaterThanOrEqual(frame?.x ?? 0)
    expect((opened?.x ?? 0) + (opened?.width ?? 0)).toBeLessThanOrEqual(
      (frame?.x ?? 0) + (frame?.width ?? 0),
    )
    expect(await boxes(page)).toEqual(before)
  })

  test('opens on keyboard focus and closes with Escape', async ({ page }) => {
    await page.goto('demos/hover-panels/')
    const demo = page.getByRole('region', { name: 'Products with hover panels' })
    const cell = demo.locator('[data-laneflow-slot="0"]')
    await cell.focus()
    await expect(cell).toHaveClass(/open/)
    await page.keyboard.press('Escape')
    await expect(cell).not.toHaveClass(/open/)
  })
})
