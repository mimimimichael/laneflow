import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import SsrFixture from './SsrFixture.svelte'
import TwoFlows from './TwoFlows.svelte'

interface Product {
  id: number
  ratio: number
}

const products = (count: number): Product[] =>
  Array.from({ length: count }, (_, i) => ({
    id: i,
    ratio: 0.6 + ((i * 7919) % 97) / 97,
  }))

describe('LaneFlow server rendering', () => {
  it('renders the first serverCount items with the flow CSS and attributes', () => {
    const { body } = render(SsrFixture, {
      props: {
        products: products(40),
        lanes: { 0: 2, 720: 4 },
        serverCount: 12,
        label: 'Products',
      },
    })
    expect(body).toContain('<style>')
    expect(body).toContain('data-laneflow-slot="11"')
    expect(body).not.toContain('data-laneflow-slot="12"')
    expect(body).toContain('role="feed"')
    expect(body).toContain('aria-label="Products"')
    expect(body).toContain('data-id="11"')
  })

  it('turns server rendering off with serverCount 0', () => {
    const { body } = render(SsrFixture, { props: { products: products(10), serverCount: 0 } })
    expect(body).not.toContain('<style>')
    expect(body).not.toContain('data-laneflow-slot')
  })

  it('gives each flow its own server CSS id', () => {
    const { body } = render(TwoFlows, { props: { products: products(10) } })
    const ids = [
      ...new Set([...body.matchAll(/data-laneflow="([^"]+)"/g)].map((match) => match[1])),
    ]
    expect(ids).toHaveLength(2)
    expect(ids[0]).not.toBe(ids[1])
    for (const id of ids) expect(body).toContain(`[data-laneflow="${id}"]`)
  })
})
