import { expect, type Locator, type Page, test } from '@playwright/test'
import { frameworks, sidebar } from '../docs/sidebar.mjs'
import { productData } from '../docs/src/data/products.ts'

const section = sidebar.find((entry) => entry.label === 'Demos')
const slugs = (section && 'items' in section ? section.items : [])
  .map((item) => item.slug)
  .filter((slug) => slug !== 'demos')

/** Slot and box of every cell of a flow. */
const boxes = (feed: Locator) =>
  feed.locator('[data-laneflow-slot]').evaluateAll((cells) =>
    cells.map((cell) => {
      const { x, y, width, height } = cell.getBoundingClientRect()
      return { slot: cell.getAttribute('data-laneflow-slot'), x, y, width, height }
    }),
  )

/** How far each mounted cell moves along an axis within `ms`. */
async function motion(page: Page, feed: Locator, axis: 'x' | 'y', ms = 600) {
  // Lanes that just stopped snap to device pixels in the next frame.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  const before = new Map((await boxes(feed)).map((box) => [box.slot, box]))
  await page.waitForTimeout(ms)
  return (await boxes(feed)).flatMap((box) => {
    const prev = before.get(box.slot)
    return prev ? [box[axis] - prev[axis]] : []
  })
}

test('the overview links every demo, and every demo runs and shows its code', async ({ page }) => {
  expect(slugs.length).toBeGreaterThanOrEqual(5)
  await page.goto('demos/')
  for (const slug of slugs) {
    await expect(page.locator(`main a[href$="/${slug}/"]`).first()).toBeVisible()
  }
  for (const slug of slugs) {
    await page.goto(`${slug}/`)
    await expect(page.getByRole('feed').getByRole('article').first()).toBeVisible()
    await expect(page.locator('main .expressive-code').first()).toContainText('createLaneFlow')
  }
})

/** Import that marks a snippet as the code of its framework. */
const frameworkImport: Record<string, string> = {
  js: "from '@laneflow/core'",
  react: "from '@laneflow/react'",
  vue: "from '@laneflow/vue'",
  svelte: "from '@laneflow/svelte'",
  'web-component': "from '@laneflow/core/element'",
}

const picker = (page: Page) => page.locator('header').first().getByLabel('Framework')

/** The code panel of the demo that is in view. */
const shownCode = (page: Page) => page.locator('main .framework-code-panel:not([hidden])').first()

test.describe('the framework choice on demo pages', () => {
  test('the live demo and the code shown follow the framework picked', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('demos/product-details/')
    await page.waitForFunction(() => customElements.get('lf-framework-picker'))
    const demo = page.locator('[data-demo="product-details"]')
    // The code has no framework tabs; the header picker alone chooses it.
    await expect(page.locator('main [role="tablist"]')).toHaveCount(0)
    await expect(demo).toHaveAttribute('data-framework', 'js')
    await expect(shownCode(page)).toContainText(frameworkImport.js ?? '')

    for (const framework of frameworks) {
      await picker(page).selectOption(framework.id)
      await expect(demo).toHaveAttribute('data-framework', framework.id)
      // Exactly one live flow, and it runs the chosen framework's demo.
      await expect(demo.getByRole('feed')).toHaveCount(1)
      const feed = demo.getByRole('feed', { name: 'Products' })
      await expect(feed.getByRole('article').first()).toBeVisible()
      await expect(shownCode(page)).toContainText(frameworkImport[framework.id] ?? '')
      // The demo works, not just renders: details open on click.
      const cell = feed.locator('[data-laneflow-slot="1"]')
      await cell.click()
      await expect(cell.getByRole('button', { name: 'Add to bag' })).toBeVisible()
    }
    expect(errors).toEqual([])
  })

  test('every demo runs live in every framework', async ({ page }) => {
    test.setTimeout(120_000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    for (const slug of slugs) {
      await page.goto(`${slug}/`)
      await page.waitForFunction(() => customElements.get('lf-framework-picker'))
      await expect(page.locator('main [role="tablist"]'), slug).toHaveCount(0)
      const name = slug.split('/').pop() ?? slug
      const demo = page.locator(`[data-demo="${name}"]`)
      for (const framework of frameworks) {
        await picker(page).selectOption(framework.id)
        await expect(demo).toHaveAttribute('data-framework', framework.id)
        await expect(demo.getByRole('feed').first(), `${slug} in ${framework.id}`).toBeVisible()
        await expect(demo.getByRole('article').first(), `${slug} in ${framework.id}`).toBeVisible()
        await expect(shownCode(page)).toContainText(frameworkImport[framework.id] ?? '')
      }
    }
    expect(errors).toEqual([])
  })

  test('each demo responds to input in every framework', async ({ page }) => {
    test.setTimeout(180_000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const open = async (slug: string, id: string) => {
      await page.goto(`demos/${slug}/`)
      await page.waitForFunction(() => customElements.get('lf-framework-picker'))
      await picker(page).selectOption(id)
      const demo = page.locator(`[data-demo="${slug}"]`)
      await expect(demo).toHaveAttribute('data-framework', id)
      await expect(demo.getByRole('article').first()).toBeVisible()
    }

    for (const framework of frameworks) {
      const id = framework.id
      // Filter and sort: filter to robots, then sort by price.
      await open('filter-and-sort', id)
      await expect(page.locator('output')).toHaveText('36 products')
      await page.getByRole('radio', { name: 'Robots' }).check()
      const robots = productData.filter((product) => product.category === 'Robots')
      await expect(page.locator('output')).toHaveText(`${robots.length} products`)
      const names = await page
        .getByRole('feed', { name: 'Catalog' })
        .locator('.name')
        .allTextContents()
      expect(names.length, id).toBeGreaterThan(3)
      for (const name of names)
        expect(
          robots.map((robot) => robot.name),
          id,
        ).toContain(name)
      await page.getByLabel('Sort by').selectOption('cheapest')
      const prices = (
        await page.getByRole('feed', { name: 'Catalog' }).locator('.price').allTextContents()
      ).map((text) => Number(text.slice(1)))
      expect(prices, id).toEqual([...prices].sort((a, b) => a - b))

      // Gallery: open the first print and page through the lightbox.
      await open('gallery', id)
      const wall = page.getByRole('feed', { name: 'Prints' })
      await wall.getByRole('button').first().click()
      const lightbox = page.getByRole('dialog', { name: 'Print viewer' })
      await expect(lightbox, id).toContainText('1 of 36')
      await lightbox.getByRole('button', { name: 'Next print' }).click()
      await expect(lightbox, id).toContainText('2 of 36')
      await page.keyboard.press('Escape')
      await expect(lightbox, id).toBeHidden()

      // Mixed feed: the deal clock runs.
      await open('mixed-feed', id)
      const clock = page.locator('.deal time').first()
      await expect(clock, id).toHaveText(/^\d\d:\d\d:\d\d$/)
      const before = await clock.textContent()
      await expect(clock, id).not.toHaveText(before ?? '')

      // Marquee: rows drift in opposite directions and stop when paused.
      await open('marquee', id)
      const brands = page.getByRole('feed', { name: 'Brands' })
      await expect(brands.getByRole('article').first()).toBeVisible()
      await expect(async () => {
        const signs = new Set((await motion(page, brands, 'x', 300)).map(Math.sign))
        expect(signs, id).toEqual(new Set([-1, 1]))
      }).toPass()
      await page.getByRole('button', { name: 'Pause motion' }).click()
      await expect(page.getByRole('button', { name: 'Resume motion' }), id).toBeVisible()
      expect(
        (await motion(page, brands, 'x')).every((moved) => moved === 0),
        id,
      ).toBe(true)

      // Shop window: a touch opens the details and stops the lanes.
      await page.setViewportSize({ width: 1280, height: 1000 })
      await open('shop-window', id)
      const feed = page.getByRole('feed', { name: 'New in store' })
      const lanes = page.locator('.lanes')
      await expect(feed.getByRole('article').first()).toBeVisible()
      await lanes.scrollIntoViewIfNeeded()
      const position = await lanes.evaluate((el) => {
        const frame = el.getBoundingClientRect()
        const middles = [...el.querySelectorAll('.item')].map((item) => {
          const box = item.getBoundingClientRect()
          return {
            x: box.x + box.width / 2 - frame.x,
            y: box.y + box.height / 2 - frame.y,
          }
        })
        return middles.find(({ y }) => y > 150 && y < 350)
      })
      if (!position) throw new Error(`${id}: no product in view`)
      await lanes.click({ position })
      const sheet = page.getByRole('dialog')
      await expect(sheet, id).toBeVisible()
      await expect(page.getByRole('button', { name: 'Resume motion' }), id).toBeVisible()
      await sheet.getByRole('button', { name: 'Back' }).click()
      await expect(sheet, id).toBeHidden()
      await page.setViewportSize({ width: 1280, height: 720 })
    }
    expect(errors).toEqual([])
  })
})

test.describe('product details', () => {
  test('opens details on click, not on hover, without moving any item', async ({ page }) => {
    await page.goto('demos/product-details/')
    const feed = page.getByRole('feed', { name: 'Products' })
    const cell = feed.locator('[data-laneflow-slot="1"]')
    const tile = cell.locator('.tile')
    const buy = cell.getByRole('button', { name: 'Add to bag' })
    await cell.scrollIntoViewIfNeeded()
    const closed = await tile.boundingBox()
    const before = await boxes(feed)

    await cell.hover()
    await page.waitForTimeout(400)
    await expect(buy).toBeHidden()
    expect(await tile.boundingBox()).toEqual(closed)

    await cell.click()
    await expect(buy).toBeVisible()
    await expect(cell.locator('.toggle')).toHaveAttribute('aria-expanded', 'true')
    await tile.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const opened = await tile.boundingBox()
    const frame = await page.locator('.shop').boundingBox()
    if (!opened || !closed || !frame) throw new Error('not rendered')
    expect(opened.width).toBeGreaterThan(closed.width * 1.3)
    expect(opened.x).toBeGreaterThanOrEqual(frame.x)
    expect(opened.x + opened.width).toBeLessThanOrEqual(frame.x + frame.width)
    expect(opened.y).toBeGreaterThanOrEqual(frame.y)
    expect(opened.y + opened.height).toBeLessThanOrEqual(frame.y + frame.height)
    expect(await boxes(feed)).toEqual(before)
  })

  test('opens with Enter and closes with Escape, the close button or a click elsewhere', async ({
    page,
  }) => {
    await page.goto('demos/product-details/')
    const cell = page.locator('[data-laneflow-slot="0"]')
    const toggle = cell.locator('.toggle')
    const buy = cell.getByRole('button', { name: 'Add to bag' })
    await toggle.focus()
    await page.keyboard.press('Enter')
    await expect(buy).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(buy).toBeHidden()
    await expect(toggle).toBeFocused()
    // Closed cells clip their content again.
    await expect(cell).toHaveCSS('contain', 'strict')

    await toggle.click()
    await cell.getByRole('button', { name: 'Close details' }).click()
    await expect(buy).toBeHidden()

    await toggle.click()
    await expect(buy).toBeVisible()
    await page.getByRole('heading', { level: 1 }).click()
    await expect(buy).toBeHidden()
  })
})

test('filters and sorts from the start', async ({ page }) => {
  await page.goto('demos/filter-and-sort/')
  const feed = page.getByRole('feed', { name: 'Catalog' })
  const names = feed.locator('.name')
  await expect(page.locator('output')).toHaveText('36 products')
  await page.locator('#products').evaluate((el) => {
    el.scrollTop = 3000
  })

  await page.getByRole('radio', { name: 'Robots' }).check()
  const robots = productData.filter((product) => product.category === 'Robots')
  await expect(page.locator('output')).toHaveText(`${robots.length} products`)
  const shown = await names.allTextContents()
  expect(shown.length).toBeGreaterThan(3)
  for (const name of shown) expect(robots.map((robot) => robot.name)).toContain(name)
  expect(await page.locator('#products').evaluate((el) => el.scrollTop)).toBe(0)

  await page.getByLabel('Sort by').selectOption('cheapest')
  const prices = (await feed.locator('.price').allTextContents()).map((text) =>
    Number(text.slice(1)),
  )
  expect(prices).toEqual([...prices].sort((a, b) => a - b))
  await expect(feed.locator('[aria-posinset="1"]')).toBeVisible()
})

test('pages through the lightbox and leaves the wall at the last print', async ({ page }) => {
  await page.goto('demos/gallery/')
  const wall = page.getByRole('feed', { name: 'Prints' })
  await wall.getByRole('button').first().click()
  const lightbox = page.getByRole('dialog', { name: 'Print viewer' })
  await expect(lightbox).toContainText('1 of 36')
  await lightbox.getByRole('button', { name: 'Next print' }).click()
  await expect(lightbox).toContainText('2 of 36')
  for (let i = 0; i < 28; i++) await page.keyboard.press('ArrowRight')
  await expect(lightbox).toContainText('30 of 36')
  await page.keyboard.press('Escape')
  await expect(lightbox).toBeHidden()
  const print = wall.locator('[data-index="29"]')
  await expect(print).toBeFocused()
  await expect(print).toBeInViewport({ ratio: 0.9 })
})

test('runs the clock of a deal and fits every text tile', async ({ page }) => {
  // Two narrow lanes: the least room for text.
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('demos/mixed-feed/')
  const clock = page.locator('.deal time').first()
  await expect(clock).toHaveText(/^\d\d:\d\d:\d\d$/)
  const before = await clock.textContent()
  await expect(clock).not.toHaveText(before ?? '')

  const seen = new Set<string>()
  for (let top = 0; top < 6000; top += 500) {
    await page.locator('#feed').evaluate((el, y) => {
      el.scrollTop = y
    }, top)
    await page.waitForTimeout(50)
    for (const tile of await page.locator('.quote, .deal').evaluateAll((els) =>
      els.map((el) => ({
        text: el.querySelector('p, strong')?.textContent ?? '',
        over: Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth),
      })),
    )) {
      seen.add(tile.text)
      expect(tile.over, tile.text).toBeLessThanOrEqual(0)
    }
  }
  expect(seen.size).toBe(4)
})

test('runs the rows against each other until paused', async ({ page }) => {
  await page.goto('demos/marquee/')
  const feed = page.getByRole('feed', { name: 'Brands' })
  await expect(feed.getByRole('article').first()).toBeVisible()
  await expect(async () => {
    const signs = new Set((await motion(page, feed, 'x', 300)).map(Math.sign))
    expect(signs).toEqual(new Set([-1, 1]))
  }).toPass()

  await page.getByRole('button', { name: 'Pause motion' }).click()
  await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible()
  expect((await motion(page, feed, 'x')).every((moved) => moved === 0)).toBe(true)
})

test.describe('the shop window', () => {
  /** Opens the demo with the whole screen in view, and touches a product. */
  async function touch(page: Page) {
    await page.setViewportSize({ width: 1280, height: 1000 })
    await page.goto('demos/shop-window/')
    const feed = page.getByRole('feed', { name: 'New in store' })
    const lanes = page.locator('.lanes')
    await expect(feed.getByRole('article').first()).toBeVisible()
    await lanes.scrollIntoViewIfNeeded()
    const before = await lanes.boundingBox()
    // The lanes move and have gaps, so aim at the middle of a product that is in view now.
    const position = await lanes.evaluate((el) => {
      const frame = el.getBoundingClientRect()
      const middles = [...el.querySelectorAll('.item')].map((item) => {
        const box = item.getBoundingClientRect()
        return {
          x: box.x + box.width / 2 - frame.x,
          y: box.y + box.height / 2 - frame.y,
        }
      })
      return middles.find(({ y }) => y > 150 && y < 350)
    })
    if (!position) throw new Error('no product in view')
    await lanes.click({ position })
    // Focus moves into the sheet while it appears; that scrolls nothing.
    expect(await lanes.boundingBox()).toEqual(before)
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('heading')).not.toHaveText('Product')
    await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible()
    await page.mouse.move(0, 0)
    return { feed, sheet }
  }

  test('stops and shows details on touch, and runs again afterwards', async ({ page }) => {
    const { feed, sheet } = await touch(page)
    expect((await motion(page, feed, 'y', 300)).every((moved) => moved === 0)).toBe(true)
    await sheet.getByRole('button', { name: 'Back' }).click()
    await expect(sheet).toBeHidden()
    // The focus hold (4 s) and the idle delay (2 s) pass first.
    await expect(async () => {
      expect((await motion(page, feed, 'y', 300)).some((moved) => moved !== 0)).toBe(true)
    }).toPass({ timeout: 15_000 })
  })

  test('puts forgotten details away and resumes', async ({ page }) => {
    // A simulated clock skips the wait. It does not drive Web Animations, so
    // this checks the pause state; the test above checks the motion.
    await page.clock.install()
    const { sheet } = await touch(page)
    await page.clock.runFor(15_000)
    await expect(sheet).toBeVisible()
    await page.clock.runFor(6000)
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible()
  })
})

test('the pictures come from the docs site, and none is in view twice', async ({ page }) => {
  const pictures: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'image') pictures.push(request.url())
  })
  for (const slug of [
    'product-details',
    'filter-and-sort',
    'gallery',
    'mixed-feed',
    'shop-window',
  ]) {
    await page.goto(`demos/${slug}/`)
    const feed = page.getByRole('feed')
    await expect(feed.locator('img').first()).toBeVisible()
    for (let i = 0; i < 12; i++) {
      const view = await feed.evaluate((el) => {
        // The feed or its parent scrolls, depending on the demo's markup.
        const root = el.scrollHeight > el.clientHeight + 1 ? el : (el.parentElement ?? el)
        const frame = root.getBoundingClientRect()
        const shown = [...el.querySelectorAll('img')].filter((img) => {
          const box = img.getBoundingClientRect()
          return box.bottom > frame.top && box.top < frame.bottom
        })
        root.scrollTop += 450
        return shown.map((img) => img.src)
      })
      expect(view.length, slug).toBeGreaterThan(3)
      expect(view, slug).toEqual([...new Set(view)])
      await page.waitForTimeout(50)
    }
  }
  const site = new URL(page.url()).origin
  expect(pictures.length).toBeGreaterThan(30)
  for (const url of pictures)
    expect(url.startsWith('data:') || url.startsWith(site), url).toBe(true)
})
