import { expect, it } from 'vitest'
import { layout } from './compute-layout.ts'

it('the computeLayout docs example produces the documented values', () => {
  expect(layout.laneCount).toBe(3)
  expect(layout.laneSize).toBe(240)
  expect(layout.rects[0]).toEqual({
    index: 0,
    key: 'tee-01',
    lane: 0,
    x: 0,
    y: 0,
    width: 240,
    height: 372,
  })
  expect(layout.rects[3]).toEqual({
    index: 3,
    key: 'mug-04',
    lane: 2,
    x: 512,
    y: 248,
    width: 240,
    height: 372,
  })
  expect(layout.contentSize).toBe(620)
})
