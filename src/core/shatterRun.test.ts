import { describe, expect, it } from 'vitest'
import {
  initialShatterRunState,
  isActiveShatterRun,
  shatterRunReducer,
} from './shatterRun'

describe('shatterRunReducer', () => {
  it('increments the run id on each start and cancels the earlier run', () => {
    const s1 = shatterRunReducer(initialShatterRunState, { type: 'start' })
    const s2 = shatterRunReducer(s1, { type: 'start' })
    expect(s2.activeRunId).toBe(2)
    expect(isActiveShatterRun(s2, 1)).toBe(false)
    expect(isActiveShatterRun(s2, 2)).toBe(true)
  })

  it('ignores a finish for a stale run id', () => {
    const s1 = shatterRunReducer(initialShatterRunState, { type: 'start' })
    const s2 = shatterRunReducer(s1, { type: 'start' })
    expect(shatterRunReducer(s2, { type: 'finish', runId: 1 })).toBe(s2)
  })

  it('finishes the active run', () => {
    const s1 = shatterRunReducer(initialShatterRunState, { type: 'start' })
    const done = shatterRunReducer(s1, { type: 'finish', runId: 1 })
    expect(done.running).toBe(false)
    expect(isActiveShatterRun(done, 1)).toBe(false)
  })
})
