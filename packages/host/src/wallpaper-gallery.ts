import { lstatSync, readdirSync, readFileSync } from 'node:fs'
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

/** Fixed roots only: a namespaced id chooses one of two Evergarden folders, never a path. */
function findEvergarden(home: string, id: string, thumbnail: boolean): MediaFile | null {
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
          try {
            evergarden = listEvergarden(evergardenHome())
          } catch (error) {
            // An optional local source that cannot be read must not hide the reader's own albums.
            ctx.logger?.warn?.(`Wallpaper gallery (Evergarden): ${String(error)}`)
          }
          sendJson(res, 200, [...listGallery(root), ...evergarden])
          return
        }
        const thumbnail = params.has('thumbnail')
        const file = id.startsWith(EVERGARDEN_PREFIX)
          ? findEvergarden(evergardenHome(), id, thumbnail)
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
