/**
 * Shatter run reducer. Each `start` increments the active run id, which
 * cancels any earlier run. A `finish` for a stale run id is a no-op.
 * Pure: no clock, no randomness, no DOM.
 */

export interface ShatterRunState {
  /** Id of the most recently started run. 0 means no run has started. */
  readonly activeRunId: number
  /** True while the active run has started and not yet finished. */
  readonly running: boolean
}

export type ShatterRunAction =
  | { readonly type: 'start' }
  | { readonly type: 'finish'; readonly runId: number }

export const initialShatterRunState: ShatterRunState = {
  activeRunId: 0,
  running: false,
}

export function shatterRunReducer(
  state: ShatterRunState,
  action: ShatterRunAction,
): ShatterRunState {
  switch (action.type) {
    case 'start':
      return { activeRunId: state.activeRunId + 1, running: true }
    case 'finish':
      if (action.runId !== state.activeRunId || !state.running) return state
      return { activeRunId: state.activeRunId, running: false }
  }
}

/** True when `runId` is still the active run, so it may keep drawing. */
export function isActiveShatterRun(
  state: ShatterRunState,
  runId: number,
): boolean {
  return state.running && state.activeRunId === runId
}
