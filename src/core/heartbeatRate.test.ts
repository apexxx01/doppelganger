import { describe, expect, it } from 'vitest'
import { heartbeatRate } from './heartbeatRate'

describe('heartbeatRate', () => {
  it('is 0.5 pulses per second at one barrier', () => {
    expect(heartbeatRate(1)).toBe(0.5)
  })

  it('rises with the barrier count', () => {
    expect(heartbeatRate(2)).toBe(0.75)
    expect(heartbeatRate(4)).toBeGreaterThan(heartbeatRate(3))
  })

  it('caps at 2 pulses per second', () => {
    expect(heartbeatRate(7)).toBe(2)
    expect(heartbeatRate(8)).toBe(2)
    expect(heartbeatRate(10_000)).toBe(2)
  })

  it('never decreases across a range of counts', () => {
    let prev = heartbeatRate(1)
    for (let n = 2; n <= 50; n++) {
      const rate = heartbeatRate(n)
      expect(rate).toBeGreaterThanOrEqual(prev)
      prev = rate
    }
  })
})
