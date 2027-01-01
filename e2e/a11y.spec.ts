import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { fakePicsum } from './picsum.ts'

const pages = [
  '',
  'concepts/',
  'layout/',
  'looping/',
  'drift/',
  'accessibility/',
  'tools/',
  'server-rendering/',
  'js/',
  'js/guide/',
  'js/api/',
  'react/',
  'react/guide/',
  'react/api/',
  'vue/',
  'vue/guide/',
  'vue/api/',
  'svelte/',
  'svelte/guide/',
  'svelte/api/',
  'web-component/',
  'web-component/guide/',
  'web-component/api/',
  'agents/',
  'performance/',
  'migration/',
  'demos/',
  'demos/product-details/',
  'demos/filter-and-sort/',
  'demos/gallery/',
  'demos/mixed-feed/',
  'demos/marquee/',
  'demos/shop-window/',
]

for (const path of pages) {
  test(`${path || 'home'} has no accessibility violations`, async ({ page }) => {
    await fakePicsum(page)
    await page.goto(path)
    // Let demos mount and render their first items.
    await page.waitForTimeout(300)
    // WCAG 2.2 A and AA rules on the page content; the docs theme's own chrome
    // (search, navigation) is not part of laneflow.
    const results = await new AxeBuilder({ page })
      .include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(
      results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      ),
    ).toEqual([])
  })
}
