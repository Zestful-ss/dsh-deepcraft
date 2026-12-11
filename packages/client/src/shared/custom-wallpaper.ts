import { changeJson, createWriteLane, readJson } from './host-json'
import { WALLPAPER_FILE_ROUTE, WALLPAPER_ROUTE } from '../constants'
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
const listeners: ((file: WallpaperFile | null) => void)[] = []

/**
 * The wallpaper answers the reader has given, in the order they were made: a
 * source pick, a bundled pick and an upload each note one the moment its
 * control is pressed, before the settings write leaves for the host. A removal
 * that settles late compares the count it stood at and the source last asked
 * for, so a newer answer wins even while its own write is still queued — and a
 * settings page closed and opened again carries neither the count nor the
 * answer away with it.
 */
let answers = 0
let answerSource: string | null = null

/** Note the source the reader just asked for; a removal is not one of these, it reads them. */
export function noteWallpaperAnswer(source: string) {
  answers += 1
  answerSource = source
}

/** How many answers the reader has given so far. */
export function readWallpaperAnswerCount() {
  return answers
}

/** The source the reader last asked for, or null while none was picked on this page. */
export function readWallpaperAnswerSource() {
  return answerSource
}

/** The file's address, versioned so a replaced file is never served from cache. */
function urlOf(state: WallpaperState) {
  return `${WALLPAPER_FILE_ROUTE}?v=${encodeURIComponent(state.version)}`
}

function adopt(answer: WallpaperAnswer | { ok: false }, at: number): WallpaperFile | null {
  if (at !== generation) return file
  file = answer.ok === true && answer.wallpaper !== null
    ? { state: answer.wallpaper, url: urlOf(answer.wallpaper) }
    : null
  notifyAll(listeners, file)
  return file
}

/** The current wallpaper, or null while the reader has none in place. */
export function readWallpaper() {
  return file
}

/** Follow the wallpaper state; returns the unsubscriber. */
export function subscribeWallpaper(listener: (file: WallpaperFile | null) => void) {
  listeners.push(listener)
  return () => {
    const at = listeners.indexOf(listener)
    if (at !== -1) listeners.splice(at, 1)
  }
}

/**
 * Read the host half's answer, once per page unless told to read again (a file
 * dropped in by hand is seen on the next `fresh` read). A host half that does
 * not answer leaves no wallpaper (D12).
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
  return readJson<WallpaperAnswer>(WALLPAPER_ROUTE)
    .then((answer) => adopt(answer, at), () => file)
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
