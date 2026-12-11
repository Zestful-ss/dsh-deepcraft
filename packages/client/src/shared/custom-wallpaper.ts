import { changeJson, createWriteLane, readJson } from './host-json'
import { WALLPAPER_FILE_ROUTE, WALLPAPER_ROUTE } from '../constants'
import { WALLPAPER_TYPES } from '@dsh-deepcraft/contracts/wallpaper'
import type { WallpaperAnswer, WallpaperState } from '@dsh-deepcraft/contracts/wallpaper'
import { notifyAll } from '@dsh-deepcraft/engine/notify'

/**
 * The reader's own wallpaper as the page paints it: which file the host half
 * holds, each with an address that changes with its bytes. The wallpaper
 * feature's layer paints it (features/wallpaper/wallpaper.ts) and the settings
 * page replaces and removes it; both follow this one state. The answers the
 * reader gives here outlive the page that gave them, which is what a removal
 * settling after a newer pick needs.
 */

/** What the feature and the settings page read: the stored file, and its address. */
export interface WallpaperFile {
  state: WallpaperState
  url: string
}

let file: WallpaperFile | null = null
let requested = false
/** Bumped by every read, so an answer that arrives after a newer one is dropped. */
let generation = 0
const listeners: ((file: WallpaperFile | null, readError: unknown) => void)[] = []

/**
 * How much the reader may rely on the file: `pending` before the first status
 * answer, `present` or `absent` off a successful one, `failed` after a read
 * the host half did not answer or answered badly. A failed read is not a
 * removal — only a successful `wallpaper: null` proves absence — so nothing
 * may paint while the truth is unknown, and only a later authoritative answer
 * (a successful status read or a completed write) lifts the failure.
 */
let standing: 'pending' | 'present' | 'absent' | 'failed' = 'pending'

/** The rejection of the latest failed status read, or null since the last authoritative answer; subscribers hear it with the file. */
let readError: unknown = null

/** How much the reader may rely on the stored file; the wallpaper feature paints only while this is `present`. */
export function readWallpaperStanding() {
  return standing
}

/** The rejection of the latest failed status read, or null since the last authoritative answer. */
export function readWallpaperReadError() {
  return readError
}

function isStatusAnswer(answer: unknown): answer is WallpaperAnswer {
  if (answer === null || typeof answer !== 'object') return false
  const { ok, wallpaper } = answer as Partial<WallpaperAnswer>
  return ok === true && (wallpaper === null || (
    wallpaper !== undefined && typeof wallpaper === 'object'
    && typeof wallpaper.type === 'string' && Object.hasOwn(WALLPAPER_TYPES, wallpaper.type)
    && typeof wallpaper.version === 'string' && wallpaper.video === (wallpaper.type === 'video/mp4')
  ))
}

/**
 * The wallpaper answers the reader has given, in the order they were made: a
 * source pick, a bundled pick and an upload each note one the moment its
 * control is pressed, before the settings write leaves for the host. A removal
 * that settles late compares only the count it stood at: the source itself is
 * read from the settled preferences once every write in flight has landed
 * (core/prefs.ts), so a refused or superseded write never leaves a shadow
 * source behind, and a settings page closed and opened again carries the
 * count away neither with its render nor with its unmount.
 */
let answers = 0

/** Note that the reader just asked for a source or a file; a removal is not one of these, it reads the count. */
export function noteWallpaperAnswer() {
  answers += 1
}

/** How many answers the reader has given so far. */
export function readWallpaperAnswerCount() {
  return answers
}

/** The file's address, versioned so a replaced file is never served from cache. */
function urlOf(state: WallpaperState) {
  return `${WALLPAPER_FILE_ROUTE}?v=${encodeURIComponent(state.version)}`
}

/** One authoritative answer adopted: the file's truth and the last confirmed metadata move together. */
function adopt(answer: WallpaperAnswer, at: number): WallpaperFile | null {
  if (at !== generation) return file
  file = answer.wallpaper !== null
    ? { state: answer.wallpaper, url: urlOf(answer.wallpaper) }
    : null
  standing = answer.wallpaper !== null ? 'present' : 'absent'
  readError = null
  notifyAll(listeners, file, readError)
  return file
}

/**
 * The last confirmed wallpaper, or null while the reader has none in place —
 * or while the host half's truth is unconfirmed. This is the file's metadata
 * as the host last proved it; whether it may paint is `readWallpaperStanding`'s
 * answer, not this one's.
 */
export function readWallpaper() {
  return file
}

/** Follow the wallpaper state — the last confirmed file and the current read failure together; returns the unsubscriber. */
export function subscribeWallpaper(listener: (file: WallpaperFile | null, readError: unknown) => void) {
  listeners.push(listener)
  return () => {
    const at = listeners.indexOf(listener)
    if (at !== -1) listeners.splice(at, 1)
  }
}

/**
 * Read the host half's answer, once per page unless told to read again (a file
 * dropped in by hand is seen on the next `fresh` read). The promise rejects
 * when the host half does not answer, answers with a failing status, or sends
 * a document that is not the route's shape: a failed read is not a removal —
 * only a successful `wallpaper: null` proves the file is gone — so the truth
 * becomes `failed` until a later authoritative answer, and the cached file
 * keeps its last confirmed metadata for the settings tile.
 */
export function loadWallpaper(fresh = false): Promise<WallpaperFile | null> {
  // A write still in flight answers after a read that started before it:
  // ordering by send lets the read's stale answer win for good, so the read
  // waits for the write first.
  const busy = lane.busy()
  if (busy !== null) return busy.then(() => loadWallpaper(fresh), () => loadWallpaper(fresh))
  if (requested && !fresh) return Promise.resolve(file)
  requested = true
  const at = ++generation
  return readJson<unknown>(WALLPAPER_ROUTE).then(answer => {
    if (!isStatusAnswer(answer)) throw new Error('invalid wallpaper status response')
    return adopt(answer, at)
  }).catch((error: unknown) => {
    if (at !== generation) return file
    // Keep the last confirmed file for the settings tile. Only an authoritative answer clears this failure.
    requested = false
    standing = 'failed'
    readError = error
    notifyAll(listeners, file, readError)
    throw error
  })
}

/** A PUT/DELETE the route has not answered yet; reads wait on it. */
const lane = createWriteLane()

/** One change through the file route: `PUT` the bytes, `DELETE` removes them. */
function change(init: RequestInit) {
  const at = ++generation
  return lane.run(() => changeJson<WallpaperAnswer>(WALLPAPER_FILE_ROUTE, init)).then(answer => adopt(answer, at))
}


/** Replace the wallpaper with a file the reader picked; the content type names its format. */
export function uploadWallpaper(picked: File) {
  return change({ method: 'PUT', headers: { 'content-type': picked.type }, body: picked })
}

/** Remove the wallpaper: the palette's own ground comes back in its place. */
export function removeWallpaper() {
  return change({ method: 'DELETE' })
}
