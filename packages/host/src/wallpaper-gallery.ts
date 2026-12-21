import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs'
import { homedir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { WALLPAPER_GALLERY_PATH } from '@dsh-deepcraft/contracts/routes'
import { WALLPAPER_MAX_BYTES, WALLPAPER_TYPES } from '@dsh-deepcraft/contracts/wallpaper'
import type { GalleryImage } from '@dsh-deepcraft/contracts/wallpaper'
import type { DshContext, DshRoute } from '@dsh-deepcraft/engine/node/dsh'
import { fenceRefused, methodRefused, sendJson } from '@dsh-deepcraft/engine/node/http'
import { pluginPath } from './harness-home.js'
import { mediaFile, serveMedia } from './media-store.js'
import type { MediaFile } from './media-store.js'
import { sendFault } from './route-fault.js'

const TYPES = new Map<string, string>([['.jpeg', 'image/jpeg']])
for (const [type, extension] of Object.entries(WALLPAPER_TYPES)) {
  if (type.startsWith('image/')) TYPES.set(`.${extension}`, type)
}
const byName = new Intl.Collator(undefined, { numeric: true })
const THUMBNAILS = 'thumbnails'
const EVERGARDEN_PREFIX = 'evergarden:'
const EVERGARDEN_BUILTIN_ALBUM = 'Evergarden built-in'
const EVERGARDEN_JOURNAL_ALBUM = 'Evergarden Journal'
const EVERGARDEN_PREVIEW_ALBUM = 'Evergarden previews'
const PREVIEW_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const PREVIEW_HASH = /^[0-9a-f]{64}$/

/** Apply the same name restrictions to directory listings and direct file requests. */
function validName(name: string) {
  return name !== '' && name === name.trim() && !name.startsWith('.') && !name.endsWith('.') && !/[\x00-\x1f\\/:]/.test(name)
}

function directory(path: string) {
  return lstatSync(path, { throwIfNoEntry: false })?.isDirectory() === true
}

function imageIn(dir: string, name: string) {
  const type = TYPES.get(extname(name).toLowerCase())
  if (type === undefined) return null
  const path = join(dir, name)
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat?.isFile() || stat.size === 0 || stat.size > WALLPAPER_MAX_BYTES) return null
  return mediaFile(path, type, stat)
}

/** Read only metadata. A matching thumbnail is optional and never becomes the canvas image. */
function listGallery(root: string) {
  const images: GalleryImage[] = []
  if (!directory(root)) return images
  for (const album of readdirSync(root, { withFileTypes: true })) {
    if (!album.isDirectory() || !validName(album.name)) continue
    const dir = join(root, album.name)
    const thumbnails = join(dir, THUMBNAILS)
    const hasThumbnails = directory(thumbnails)
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !validName(entry.name)) continue
      const original = imageIn(dir, entry.name)
      if (original === null) continue
      const thumbnail = hasThumbnails ? imageIn(thumbnails, entry.name) : null
      images.push({
        id: `${album.name}/${entry.name}`,
        album: album.name,
        title: entry.name.slice(0, -extname(entry.name).length),
        type: original.type,
        version: original.version,
        thumbnailVersion: thumbnail?.version,
      })
    }
  }
  return images.sort((a, b) => byName.compare(a.id, b.id))
}

function findImage(root: string, id: string, thumbnail: boolean) {
  const parts = id.split('/')
  if (parts.length !== 2 || !parts.every(validName) || !directory(root)) return null
  const [album, name] = parts
  const dir = join(root, album)
  if (!directory(dir)) return null
  const original = imageIn(dir, name)
  if (original === null || !thumbnail) return original
  const thumbnails = join(dir, THUMBNAILS)
  return directory(thumbnails) ? imageIn(thumbnails, name) : null
}

/** Evergarden's own data directory; an explicit override lets a non-default install point at it. */
function evergardenHome() {
  const override = process.env.EVERGARDEN_HOME?.trim()
  return override === undefined || override === '' ? join(homedir(), '.evergarden') : resolve(override)
}

/** Evergarden's local cache; Windows defaults to %LOCALAPPDATA%\\Evergarden, other installs can override it. */
function evergardenCacheHome(): string | null {
  const override = process.env.EVERGARDEN_CACHE_HOME?.trim()
  if (override !== undefined && override !== '') return resolve(override)
  if (process.platform !== 'win32') return null
  const local = process.env.LOCALAPPDATA?.trim()
  return local === undefined || local === '' ? join(homedir(), 'AppData', 'Local', 'Evergarden') : join(local, 'Evergarden')
}

function slugTitle(slug: string) {
  return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
}

/** A journal preview gets its human title when the local manifest is readable; a malformed file only loses that title. */
function journalTitle(dir: string, slug: string) {
  try {
    const manifest = JSON.parse(readFileSync(join(dir, 'evergarden.json'), 'utf8')) as { title?: unknown }
    if (typeof manifest.title === 'string') {
      const title = manifest.title.trim()
      if (title !== '') return title.slice(0, 80)
    }
  } catch {
    // Evergarden metadata is optional here: the fixed preview path is still readable under the slug.
  }
  return slugTitle(slug)
}

/**
 * Local Evergarden wallpapers shown read-only in the existing gallery (D93).
 * The app's built-in images and downloaded journal previews stay where
 * Evergarden put them; only ids, titles and versions cross the route.
 */
function listEvergarden(home: string): GalleryImage[] {
  const images: GalleryImage[] = []
  const builtins = join(home, 'builtin', 'items')
  if (directory(builtins)) {
    for (const entry of readdirSync(builtins, { withFileTypes: true })) {
      if (!entry.isFile() || !validName(entry.name)) continue
      const original = imageIn(builtins, entry.name)
      if (original === null) continue
      const stem = entry.name.slice(0, -extname(entry.name).length)
      images.push({
        id: `${EVERGARDEN_PREFIX}builtin:${entry.name}`,
        album: EVERGARDEN_BUILTIN_ALBUM,
        title: slugTitle(stem),
        type: original.type,
        version: original.version,
      })
    }
  }
  const journals = join(home, 'journal', 'items')
  if (directory(journals)) {
    for (const entry of readdirSync(journals, { withFileTypes: true })) {
      if (!entry.isDirectory() || !validName(entry.name)) continue
      const dir = join(journals, entry.name)
      const preview = imageIn(dir, 'preview.jpg')
      if (preview === null) continue
      images.push({
        id: `${EVERGARDEN_PREFIX}journal:${entry.name}`,
        album: EVERGARDEN_JOURNAL_ALBUM,
        title: journalTitle(dir, entry.name),
        type: preview.type,
        version: preview.version,
      })
    }
  }
  return images.sort((a, b) => byName.compare(a.id, b.id))
}

function downloadedJournalIds(home: string): Set<string> {
  const ids = new Set<string>()
  const journals = join(home, 'journal', 'items')
  if (directory(journals)) {
    for (const entry of readdirSync(journals, { withFileTypes: true })) {
      if (entry.isDirectory() && validName(entry.name)) ids.add(entry.name)
    }
  }
  return ids
}

function catalogTitle(item: { id?: unknown, title?: unknown }, fallback: string): string {
  const title = item.title
  if (typeof title === 'string' && title.trim() !== '') return title.trim().slice(0, 80)
  if (title !== null && typeof title === 'object') {
    const texts = title as Record<string, unknown>
    for (const key of ['en', 'zh-Hans']) {
      const text = texts[key]
      if (typeof text === 'string' && text.trim() !== '') return text.trim().slice(0, 80)
    }
  }
  return fallback
}

function imageObject(path: string): MediaFile | null {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat?.isFile() || stat.size === 0 || stat.size > WALLPAPER_MAX_BYTES) return null
  let fd: number | null = null
  try {
    fd = openSync(path, 'r')
    const head = Buffer.alloc(12)
    readSync(fd, head, 0, head.length, 0)
    const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
    const png = head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    const webp = head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP'
    if (jpeg) return mediaFile(path, 'image/jpeg', stat)
    if (png) return mediaFile(path, 'image/png', stat)
    if (webp) return mediaFile(path, 'image/webp', stat)
    return null
  } catch {
    // An unreadable or concurrently removed cache object is skipped like a missing one.
    return null
  } finally {
    if (fd !== null) closeSync(fd)
  }
}

/**
 * Catalog previews already cached by Evergarden, including issues the reader
 * has not downloaded yet (D93). Only cached objects named by a local catalog
 * are listed; one already downloaded as a journal item is not repeated.
 */
function listEvergardenPreviews(cacheHome: string, downloaded: Set<string>): GalleryImage[] {
  const images: GalleryImage[] = []
  const seen = new Set<string>()
  const addCatalog = (catalogFile: string, objects: string) => {
    let catalog: { items?: unknown }
    try {
      catalog = JSON.parse(readFileSync(catalogFile, 'utf8')) as { items?: unknown }
    } catch {
      // A cache catalog can be absent or incomplete while Evergarden writes it.
      return
    }
    if (!Array.isArray(catalog.items)) return
    for (const raw of catalog.items) {
      if (raw === null || typeof raw !== 'object') continue
      const item = raw as { id?: unknown, title?: unknown, thumb?: { sha256?: unknown, type?: unknown } }
      const itemId = typeof item.id === 'string' && validName(item.id) ? item.id : null
      if (itemId !== null && downloaded.has(itemId)) continue
      const hash = item.thumb?.sha256
      if (typeof hash !== 'string' || !PREVIEW_HASH.test(hash) || seen.has(hash)) continue
      if (typeof item.thumb?.type !== 'string' || !PREVIEW_TYPES.has(item.thumb.type)) continue
      const file = imageObject(join(objects, hash.slice(0, 2), hash))
      if (file === null) continue
      seen.add(hash)
      images.push({
        id: `${EVERGARDEN_PREFIX}preview:${hash}`,
        album: EVERGARDEN_PREVIEW_ALBUM,
        title: catalogTitle(item, itemId ?? hash.slice(0, 8)),
        type: file.type,
        version: file.version,
      })
    }
  }
  const journal = join(cacheHome, 'journal')
  addCatalog(join(journal, 'sources', 'journal-official', '_', 'catalog.json'), join(journal, 'objects'))
  const extras = join(journal, 'extra')
  if (directory(extras)) {
    for (const source of readdirSync(extras, { withFileTypes: true })) {
      if (!source.isDirectory() || !validName(source.name)) continue
      const objects = join(extras, source.name, 'objects')
      const catalogs = join(extras, source.name, 'sources')
      if (!directory(catalogs)) continue
      for (const catalog of readdirSync(catalogs, { withFileTypes: true })) {
        if (!catalog.isDirectory() || !validName(catalog.name)) continue
        addCatalog(join(catalogs, catalog.name, '_', 'catalog.json'), objects)
      }
    }
  }
  return images.sort((a, b) => byName.compare(a.id, b.id))
}

function findEvergardenPreview(cacheHome: string, hash: string): MediaFile | null {
  if (!PREVIEW_HASH.test(hash)) return null
  const journal = join(cacheHome, 'journal')
  const objectPath = (objects: string) => join(objects, hash.slice(0, 2), hash)
  const direct = imageObject(objectPath(join(journal, 'objects')))
  if (direct !== null) return direct
  const extras = join(journal, 'extra')
  if (!directory(extras)) return null
  for (const source of readdirSync(extras, { withFileTypes: true })) {
    if (!source.isDirectory() || !validName(source.name)) continue
    const found = imageObject(objectPath(join(extras, source.name, 'objects')))
    if (found !== null) return found
  }
  return null
}

/** Fixed roots only: a namespaced id chooses one of two Evergarden folders, never a path. */
function findEvergarden(home: string, cacheHome: string | null, id: string, thumbnail: boolean): MediaFile | null {
  if (thumbnail || !id.startsWith(EVERGARDEN_PREFIX)) return null
  const key = id.slice(EVERGARDEN_PREFIX.length)
  if (key.startsWith('builtin:')) {
    const name = key.slice('builtin:'.length)
    return validName(name) ? imageIn(join(home, 'builtin', 'items'), name) : null
  }
  if (key.startsWith('journal:')) {
    const slug = key.slice('journal:'.length)
    if (!validName(slug)) return null
    const dir = join(home, 'journal', 'items', slug)
    return directory(dir) ? imageIn(dir, 'preview.jpg') : null
  }
  if (key.startsWith('preview:') && cacheHome !== null) {
    return findEvergardenPreview(cacheHome, key.slice('preview:'.length))
  }
  return null
}

/** Local albums live outside the package and outside the upload and removal route (D75, D87). */
export function galleryRoute(ctx: DshContext): DshRoute {
  return {
    kind: 'exact',
    path: WALLPAPER_GALLERY_PATH,
    handler(req, res, peer) {
      const params = new URL(req.url ?? '/', 'http://local').searchParams
      const id = params.get('id')
      if (methodRefused(req, res, id === null ? ['GET'] : ['GET', 'HEAD']) || fenceRefused(ctx, req, res, peer)) return
      try {
        const root = pluginPath(ctx, 'wallpapers')
        if (id === null) {
          let evergarden: GalleryImage[] = []
          const append = (load: () => GalleryImage[]) => {
            try {
              evergarden.push(...load())
            } catch (error) {
              // An optional local source that cannot be read must not hide the reader's own albums.
              ctx.logger?.warn?.(`Wallpaper gallery (Evergarden): ${String(error)}`)
            }
          }
          const home = evergardenHome()
          append(() => listEvergarden(home))
          const cache = evergardenCacheHome()
          if (cache !== null) append(() => listEvergardenPreviews(cache, downloadedJournalIds(home)))
          sendJson(res, 200, [...listGallery(root), ...evergarden])
          return
        }
        const thumbnail = params.has('thumbnail')
        const file = id.startsWith(EVERGARDEN_PREFIX)
          ? findEvergarden(evergardenHome(), evergardenCacheHome(), id, thumbnail)
          : findImage(root, id, thumbnail)
        if (file === null) {
          res.writeHead(404, { 'cache-control': 'no-store' })
          res.end()
          return
        }
        serveMedia(file, req, res, { 'cache-control': 'private, no-cache' })
      } catch (error) {
        // Keep a local filesystem failure out of other sources and paths out of the response.
        ctx.logger?.warn?.(`Wallpaper gallery: ${String(error)}`)
        sendFault(res, error, () => ({ ok: false, error: 'Cannot read the wallpaper gallery' }))
      }
    },
  }
}
