import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const pages = [
  '',
  'concepts/',
  'layout/',
  'looping/',
  'runtime/',
  'drift/',
  'accessibility/',
  'tools/',
]

for (const path of pages) {
  test(`${path || 'home'} has no accessibility violations`, async ({ page }) => {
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
