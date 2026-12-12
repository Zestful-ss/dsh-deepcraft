import { notifyAll } from '@dsh-deepcraft/engine/notify'
import type { GalleryImage } from '@dsh-deepcraft/contracts/wallpaper'
import { WALLPAPER_GALLERY_ROUTE } from '../../constants'
import { readJson } from '../../shared/host-json'
import type { WallpaperFile } from '../../shared/custom-wallpaper'

interface GalleryTile extends WallpaperFile {
  id: string
  title: string
  thumbnail: string
}

interface Gallery {
  albums: Map<string, GalleryTile[]>
  images: Map<string, GalleryTile>
  error?: string
}

let gallery: Gallery | null = null
let pending: Promise<Gallery> | null = null
const listeners: (() => void)[] = []

export function readGallery() {
  return gallery
}

export function subscribeGallery(listener: () => void) {
  listeners.push(listener)
  return () => {
    const index = listeners.indexOf(listener)
    if (index !== -1) listeners.splice(index, 1)
  }
}

function tiles(entries: GalleryImage[]): Gallery {
  const albums = new Map<string, GalleryTile[]>()
  const images = new Map<string, GalleryTile>()
  for (const { album, id, title, type, version, thumbnailVersion } of entries) {
    const base = `${WALLPAPER_GALLERY_ROUTE}?id=${encodeURIComponent(id)}`
    const url = `${base}&v=${encodeURIComponent(version)}`
    // Two originals may have the same size and timestamp. The bake key must include the name.
    const tile = {
      id, title, url,
      state: { type, version: url, video: false },
      thumbnail: thumbnailVersion === undefined ? url : `${base}&thumbnail=1&v=${encodeURIComponent(thumbnailVersion)}`,
    }
    const group = albums.get(album)
    if (group === undefined) albums.set(album, [tile])
    else group.push(tile)
    images.set(id, tile)
  }
  return { albums, images }
}

/** The picker can join the renderer's read. Re-entry and explicit refresh supersede older reads. */
export function loadGallery(reason: 'enter' | 'open' | 'refresh') {
  if (reason === 'open' && pending !== null) return
  if (reason === 'enter') gallery = null
  const request = readJson<GalleryImage[]>(WALLPAPER_GALLERY_ROUTE).then(tiles).catch((error: unknown): Gallery => {
    // A failed listing withdraws stale files and leaves the other sources usable. The picker reports it.
    return { albums: new Map(), images: new Map(), error: error instanceof Error ? error.message : String(error) }
  })
  pending = request
  void request.then(next => {
    if (pending !== request) return
    pending = null
    gallery = next
    notifyAll(listeners)
  })
}
