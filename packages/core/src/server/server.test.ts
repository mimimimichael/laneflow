import { describe, expect, it } from 'vitest'
import { renderServerLayout, renderToHtml } from './server.ts'

interface Product {
  id: string
  name: string
  ratio: number
}

const products: Product[] = Array.from({ length: 100 }, (_, i) => ({
  id: `sku-${i}`,
  name: `Product <${i}>`,
  ratio: 0.6 + ((i * 7919) % 97) / 97,
}))

const options = {
  getKey: (p: Product) => p.id,
  getAspectRatio: (p: Product) => p.ratio,
  lanes: { 0: 2, 480: 3, 720: 4 },
  gap: 12,
  count: 12,
  label: 'Products',
}

describe('server rendering', () => {
  it('names each article with getLabel', () => {
    const { cells } = renderServerLayout(products, { ...options, getLabel: (p) => p.name })
    expect(cells[0]?.attributes['aria-label']).toBe('Product <0>')
    expect(renderServerLayout(products, options).cells[0]?.attributes['aria-label']).toBe(undefined)
  })

  it('marks an empty feed busy unless the source is exhausted', () => {
    expect(renderServerLayout([], options).contentAttributes['aria-busy']).toBe('true')
    expect(
      renderServerLayout([], { ...options, exhausted: true }).contentAttributes['aria-busy'],
    ).toBe('false')
    expect(renderServerLayout(products, options).contentAttributes['aria-busy']).toBe('false')
  })

  it('keeps the server CSS under 300 bytes per item and lane-count range', () => {
    const lanes = { 0: 2, 480: 3, 720: 4, 1200: 5 }
    for (const count of [12, 24, 48]) {
      const css = renderServerLayout(products, { ...options, lanes, count }).css
      expect(css.length).toBeLessThan(300 * count * 4 + 1000)
    }
  })

  it('names each server item by key, so the client can check it takes over the same item', () => {
    const cells = renderServerLayout(products, options).cells
    expect(cells.map((c) => c.attributes['data-laneflow-key'])).toEqual(
      products.slice(0, 12).map((p) => p.id),
    )
  })

  it('puts the first items with their content and links into the HTML, in item order', () => {
    const html = renderToHtml(
      products,
      options,
      (p) => `<a href="/p/${p.id}">${p.name.replace(/</g, '&lt;')}</a>`,
    )
    for (let i = 0; i < 12; i++) expect(html).toContain(`<a href="/p/sku-${i}">`)
    expect(html).not.toContain('sku-12"')
    const order = [
      ...html.slice(html.indexOf('</style>')).matchAll(/data-laneflow-slot="(\d+)"/g),
    ].map((m) => Number(m[1]))
    expect(order).toEqual(Array.from({ length: 12 }, (_, i) => i))
    expect(html).toContain('role="feed"')
    expect(html).toContain('aria-label="Products"')
    expect(html).toContain('aria-posinset="1"')
  })

  it('renders the root as a custom element when given a tag name', () => {
    const html = renderToHtml(products, { ...options, tagName: 'lane-flow' }, (p) => p.id)
    expect(html).toMatch(/^<style>:where\(lane-flow\)\{display:block\}/)
    expect(html).toContain('<lane-flow data-laneflow="lf">')
    expect(html.endsWith('</lane-flow>')).toBe(true)
    // Anything that is not an element name falls back to a div.
    const unsafe = renderToHtml(products, { ...options, tagName: 'x onload=alert(1)' }, (p) => p.id)
    expect(unsafe).toContain('<div data-laneflow="lf">')
    expect(unsafe).not.toContain('onload')
  })

  it('emits one container query per lane range and no motion', () => {
    const { css } = renderServerLayout(products, {
      ...options,
      drift: { speed: 40, lanes: [1, -1] },
    })
    expect(css.match(/@container/g)).toHaveLength(3)
    expect(css).toContain('(width < 480px)')
    expect(css).toContain('(width >= 480px) and (width < 720px)')
    expect(css).toContain('(width >= 720px)')
    expect(css).not.toMatch(/animation|transition/)
    expect(css).not.toMatch(/\de[+-]\d/)
  })

  it('sanitizes the id used in selectors and attributes', () => {
    const out = renderServerLayout(products, { ...options, id: 'a"]{}' })
    expect(out.rootAttributes['data-laneflow']).toBe('a____')
    expect(out.css).toContain('[data-laneflow="a____"]')
  })

  it('renders fewer items when the list is short, and nothing for an empty list', () => {
    expect(renderServerLayout(products.slice(0, 3), options).cells).toHaveLength(3)
    const empty = renderServerLayout([], options)
    expect(empty.cells).toHaveLength(0)
    expect(empty.css).toContain('height:0px')
  })
})
