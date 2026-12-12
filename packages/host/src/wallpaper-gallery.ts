import { lstatSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { WALLPAPER_GALLERY_PATH } from '@dsh-deepcraft/contracts/routes'
import { WALLPAPER_MAX_BYTES, WALLPAPER_TYPES } from '@dsh-deepcraft/contracts/wallpaper'
import type { GalleryImage } from '@dsh-deepcraft/contracts/wallpaper'
import type { DshContext, DshRoute } from '@dsh-deepcraft/engine/node/dsh'
import { fenceRefused, methodRefused, sendJson } from '@dsh-deepcraft/engine/node/http'
import { pluginPath } from './harness-home.js'
import { mediaFile, serveMedia } from './media-store.js'
import { sendFault } from './route-fault.js'

const TYPES = new Map<string, string>([['.jpeg', 'image/jpeg']])
for (const [type, extension] of Object.entries(WALLPAPER_TYPES)) {
  if (type.startsWith('image/')) TYPES.set(`.${extension}`, type)
}
const byName = new Intl.Collator(undefined, { numeric: true })
const THUMBNAILS = 'thumbnails'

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
          sendJson(res, 200, listGallery(root))
          return
        }
        const file = findImage(root, id, params.has('thumbnail'))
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
