import type { Page } from '@playwright/test'

/** Number of pages the fake Picsum API serves before it answers with an empty page. */
export const PICSUM_PAGES = 3

/** A 1x1 grey PNG. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=',
  'base64',
)

/**
 * Serves the photo stream's Picsum requests locally, so the tests neither
 * depend on the network nor on Picsum's catalog. With `failing`, the
 * API answers 500 until `heal` is called.
 */
export async function fakePicsum(
  page: Page,
  { failing = false } = {},
): Promise<{ requests: string[]; heal: () => void }> {
  const requests: string[] = []
  let broken = failing
  await page.route('https://picsum.photos/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/v2/list') {
      requests.push(url.search)
      const number = Number(url.searchParams.get('page'))
      const limit = Number(url.searchParams.get('limit'))
      if (broken) return route.fulfill({ status: 500, body: 'unavailable' })
      const photos =
        number > PICSUM_PAGES
          ? []
          : Array.from({ length: limit }, (_, i) => {
              const id = (number - 1) * limit + i
              return {
                id: String(id),
                author: `Author ${id}`,
                width: [3000, 2000, 4000, 1600][id % 4],
                height: [2000, 3000, 3000, 1600][id % 4],
                url: '',
                download_url: '',
              }
            })
      return route.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(photos),
      })
    }
    return route.fulfill({ contentType: 'image/png', body: PIXEL })
  })
  return { requests, heal: () => (broken = false) }
}
