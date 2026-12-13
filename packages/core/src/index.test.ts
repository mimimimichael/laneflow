import { describe, expect, it } from 'vitest'
import { VERSION } from './index.ts'

describe('laneflow', () => {
  it('exports its version', () => {
    expect(VERSION).toBe('0.0.0')
  })
})
