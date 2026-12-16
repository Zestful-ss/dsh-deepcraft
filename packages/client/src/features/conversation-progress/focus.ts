/**
 * Pure rules for the running turn's progress view (D90): which top-level rows
 * stay visible while a turn runs, which one is the current action, and whether
 * the live view may still write its temporary presentation.
 */

export type ProgressRow =
  | { kind: 'group', live: boolean, expanded: boolean }
  | { kind: 'reply', streaming: boolean }
  | { kind: 'boundary' }

export interface ProgressSelection {
  /** Indices of rows that go into the earlier record behind the reveal button. */
  earlier: number[]
  /** Index of the single live group after the latest reply, or null. */
  current: number | null
}

/**
 * Select the rows of one open turn to fold into the earlier record. The latest
 * assistant reply stays intact (it may be the final answer streaming in), and
 * at most one live group after it is the current action. Any boundary, two
 * live groups, a live group followed by text, or an earlier reply still
 * streaming returns the host's full view untouched.
 */
export function selectProgress(rows: readonly ProgressRow[]): ProgressSelection {
  const empty = (): ProgressSelection => ({ earlier: [], current: null })
  if (rows.length === 0) return empty()
  let latestReply = -1
  let live = -1
  let liveCount = 0
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (row.kind === 'boundary') return empty()
    if (row.kind === 'reply') latestReply = i
    else if (row.kind === 'group' && row.live) {
      liveCount += 1
      if (liveCount > 1) return empty()
      live = i
    }
  }
  if (live !== -1 && latestReply !== -1 && live < latestReply) return empty()
  for (let i = 0; i < latestReply; i++) {
    const row = rows[i]
    if (row.kind === 'reply' && row.streaming) return empty()
  }
  const earlier: number[] = []
  for (let i = 0; i < rows.length; i++) {
    if (i === latestReply || i === live) continue
    earlier.push(i)
  }
  return { earlier, current: live === -1 ? null : live }
}

export type ProgressPhase = 'live' | 'hold' | 'release'

/**
 * Whether the live presentation may write ('live'), must keep only what it
 * already folded ('hold'), or has to hand the turn back to the host
 * ('release'). The native completion control, an unknown or missing turn
 * status, and a closed or holding running row decide it in that order so no
 * full process flashes between the running row and the completion control.
 */
export function progressPhase(status: string | undefined, holding: boolean, completedControl: boolean): ProgressPhase {
  if (completedControl) return 'release'
  if (status !== 'open' && status !== 'closed') return 'release'
  if (holding || status === 'closed') return 'hold'
  return 'live'
}
