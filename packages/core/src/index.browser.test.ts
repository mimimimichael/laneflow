import { describe, expect, it } from 'vitest'
import { VERSION } from './index.ts'

describe('laneflow in a real browser', () => {
  it('loads in the browser and can measure layout', () => {
    const el = document.createElement('div')
    el.style.width = '320px'
    document.body.append(el)
    expect(el.getBoundingClientRect().width).toBe(320)
    expect(VERSION).toBe('0.0.0')
    el.remove()
  })
})
