/**
 * The image paint the wallpaper surfaces belong to (features/wallpaper/wallpaper.ts):
 * the mount, the shown marker and the tone over them are one paint's at a time.
 * A key names the bitmap a paint is about to put up, so a repaint of the same
 * key settles against the same answer; the sequence retires every paint a newer
 * one has replaced, whichever way that paint ends. A failure arriving from a
 * paint the page already left therefore clears nothing (D12) — including a
 * filter walked A → B → A, where the first A's key is standing again but the
 * paint that carried it is not.
 */

/** One paint's claim on the surfaces. */
export interface PaintToken {
  key: string
  seq: number
}

/** The surfaces' answer to who may write them. */
export interface PaintLedger {
  /** Claim the surfaces for one paint of this key. */
  begin(key: string): PaintToken
  /** Whether this paint still owns the surfaces: its key stands and no newer paint, video or teardown came after it. */
  owns(token: PaintToken): boolean
  /** The key the surfaces carry, or null while no paint stands. */
  standing(): string | null
  /** Retire every paint in flight; the surfaces belong to whatever comes next. */
  retire(): void
}

/** One ledger: a standing key and the sequence that retires the claims before it. */
export function createPaintLedger(): PaintLedger {
  let seq = 0
  let key: string | null = null
  return {
    begin(next) {
      key = next
      seq += 1
      return { key: next, seq }
    },
    owns(token) {
      return token.seq === seq && token.key === key
    },
    standing() {
      return key
    },
    retire() {
      key = null
      seq += 1
    },
  }
}
