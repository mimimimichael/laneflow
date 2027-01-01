import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { NumberDeque } from './deque.ts'

describe('NumberDeque', () => {
  it('behaves like an array under any sequence of operations', async () => {
    const op = fc.oneof(
      fc.record({ kind: fc.constant('pushBack' as const), value: fc.integer() }),
      fc.record({ kind: fc.constant('pushFront' as const), value: fc.integer() }),
      fc.record({ kind: fc.constant('popBack' as const) }),
      fc.record({ kind: fc.constant('popFront' as const) }),
      fc.record({ kind: fc.constant('clear' as const) }),
    )
    await fc.assert(
      fc.property(fc.array(op, { maxLength: 300 }), (ops) => {
        const deque = new NumberDeque()
        const model: number[] = []
        for (const o of ops) {
          if (o.kind === 'pushBack') {
            deque.pushBack(o.value)
            model.push(o.value)
          } else if (o.kind === 'pushFront') {
            deque.pushFront(o.value)
            model.unshift(o.value)
          } else if (o.kind === 'popBack') expect(deque.popBack()).toBe(model.pop())
          else if (o.kind === 'popFront') expect(deque.popFront()).toBe(model.shift())
          else {
            deque.clear()
            model.length = 0
          }
          expect(deque.length).toBe(model.length)
          expect(deque.first()).toBe(model[0])
          expect(deque.last()).toBe(model[model.length - 1])
        }
        expect(Array.from({ length: deque.length }, (_, i) => deque.at(i))).toEqual(model)
      }),
    )
  })

  it('finds the lower bound of a monotonic predicate', () => {
    const deque = new NumberDeque()
    for (const v of [1, 3, 5, 7]) deque.pushBack(v)
    expect(deque.lowerBound((v) => v >= 4)).toBe(2)
    expect(deque.lowerBound((v) => v >= 0)).toBe(0)
    expect(deque.lowerBound((v) => v >= 9)).toBe(4)
  })
})
