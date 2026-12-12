import { BACKGROUND_OPACITY_VAR, PALETTE_ATTR, QUIET_ATTR, WALLPAPER_BUILTIN, WALLPAPER_CUSTOM, WALLPAPER_FILTER_COOL, WALLPAPER_FILTER_MONO, WALLPAPER_FILTER_NONE, WALLPAPER_FILTER_WARM, WALLPAPER_MEDIA_ATTR, WALLPAPER_MOUNT_ATTR, WALLPAPER_MOTION_DYNAMIC, WALLPAPER_SHOWN_ATTR } from '../../constants'
import { PALETTE_HOST, WALLPAPER_GALLERY } from '@dsh-deepcraft/contracts/prefs'
import { WALLPAPERS } from 'virtual:dsh-deepcraft/generated'
import { motionReduced, readPrefs, subscribePrefs } from '../../core/prefs'
import { motionMs } from '../../shared/motion'
import { loadWallpaper, readWallpaper, readWallpaperStanding, subscribeWallpaper } from '../../shared/custom-wallpaper'
import { decodeImage } from '../../shared/body-mount'
import { subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { DARK_THEME_ATTRIBUTE } from '@dsh-deepcraft/contracts/dom'
import { createWallpaperTone } from './wallpaper-tone'
import { createPaintLedger } from './paint-ledger'
import { createBakeCache } from './bake-cache'
import { loadGallery, readGallery, subscribeGallery } from './gallery'
import type { WallpaperFile } from '../../shared/custom-wallpaper'
import type { Prefs } from '../../constants'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './wallpaper.manifest'

/**
 * On the layer element itself: the stylesheets key on it, and the shared
 * scheduler ignores mutations against it (D40). The mount and media
 * attributes mark where the wallpaper paints: an image goes onto the
 * document element's canvas background, a video keeps the body's own layer.
 */
const LAYER_ATTR = 'data-dsh-deepcraft-wallpaper-layer'

/** The canvas veil over the wallpaper, as a colour-mix answer painted into the html background. */
const VEIL_PROPERTY = '--dsh-deepcraft-wallpaper-veil'
/** The media answer, as a CSS url() painted into the html background under the veil. */
const IMAGE_PROPERTY = '--dsh-deepcraft-wallpaper-image'
/** The canvas filter each colour treatment bakes into the bitmap copy; `none` leaves the pixels untouched. */
const FILTER_CSS: Record<string, string> = {
  [WALLPAPER_FILTER_NONE]: 'none',
  [WALLPAPER_FILTER_WARM]: 'sepia(.25) saturate(1.15)',
  [WALLPAPER_FILTER_COOL]: 'hue-rotate(-12deg) saturate(1.1)',
  [WALLPAPER_FILTER_MONO]: 'grayscale(1)',
}

/**
 * The reader's wallpaper paints under the whole shell. An image rides the
 * document element's canvas background (`html[data-dsh-deepcraft-wallpaper-mount="image"]`,
 * theme/wallpaper.css): the canvas layer is below everything by construction,
 * so nothing in the shell can stand between it and the veil — a negative
 * z-index child of the body, which the desktop compositor drops below the
 * document canvas entirely, cannot make that promise. The veil the reader
 * dials in with `wallpaperVisibility` sits in the same background as a
 * gradient layer above the image, and `wallpaperBlur` is baked into a canvas
 * copy of the file since a background cannot be filtered alone.
 *
 * A picture arriving over a painted one cross-fades: the outgoing picture
 * holds a copy in the body's own layer while it fades out over the canvas,
 * which already carries the new one — a background swap alone would flip
 * whole-window in one frame.
 *
 * A video cannot be a background: it keeps the body's own layer at z-index -1,
 * and `data-dsh-deepcraft-wallpaper-media="video"` gates the stylesheet's
 * body::after veil to it alone, so an image is never dimmed twice.
 *
 * The tone layer (`wallpaper-tone.ts`) supplies the vignette and grain and
 * publishes the sampled image colour while `wallpaperAccent` is on.
 *
 * The manifest installs this renderer for uploaded, bundled and local files.
 * A missing pick and the host palette both leave the canvas bare.
 */
export function install(_ctx: HostContext, _ui: FeatureUi<typeof manifest>) {
  const layer = document.createElement('div')
  layer.setAttribute(LAYER_ATTR, '')
  layer.setAttribute(QUIET_ATTR, '')
  let video: HTMLVideoElement | null = null
  let current: WallpaperFile | null = null
  let mounted = false
  let dead = false
  let lastSource: string | null = null
  /** The custom source waits for its own fresh status, since the cached file may have changed on the Host. */
  let statusFlight: Promise<WallpaperFile | null> | null = null
  let paintedUrl: string | null = null
  /** Which paint owns the surfaces: the mount, the marker and the tone answer to the standing key alone. */
  const paint = createPaintLedger()
  /**
   * Whether the layer holds the video right now. An event of a video the page
   * has taken down — a palette preview, a replaced source, a removed wallpaper
   * — must mark nothing and clear nothing: the marker and the veil of what
   * stands there are not its to touch.
   */
  let videoLive = false
  let videoRestored = false
  // A corrupt file stays down until the source changes or the host confirms it again.
  let videoFailed = false
  const tone = createWallpaperTone()

  const mountLayer = () => {
    if (mounted) return
    document.body.appendChild(layer)
    mounted = true
  }

  const retireVideo = () => {
    const element = video
    if (element === null) return
    video = null
    videoLive = false
    videoRestored = false
    // Removing the source stops reads for a detached element. Its events have lost ownership.
    element.pause()
    element.removeAttribute('src')
    element.load()
    element.remove()
  }

  /** Whether the video plays right now: the reader's choices plus the page's own visibility. */
  const plays = () =>
    current?.state.video === true
      && readPrefs().wallpaperMotion === WALLPAPER_MOTION_DYNAMIC
      && !readPrefs().wallpaperLite
      && !motionReduced()
      && document.visibilityState === 'visible'

  /** Each source owns its pick. A missing gallery image must never expose the upload. */
  const currentFile = (prefs: Prefs): WallpaperFile | null => {
    if (prefs.wallpaperSource === WALLPAPER_GALLERY) return readGallery()?.images.get(prefs.wallpaperGalleryId) ?? null
    if (prefs.wallpaperSource === WALLPAPER_BUILTIN) {
      const wallpaper = WALLPAPERS[prefs.wallpaperBuiltinId]
      if (wallpaper === undefined) return null
      return { state: { type: wallpaper.video ? 'video/mp4' : 'image/webp', version: wallpaper.url, video: wallpaper.video }, url: wallpaper.url }
    }
    // Only a confirmed-present file may paint: an unconfirmed or failed status
    // leaves the canvas bare rather than resurrecting media the host half may
    // no longer hold, and the next authoritative answer is what lifts it.
    if (readWallpaperStanding() !== 'present') return null
    return readWallpaper()
  }

  /**
   * The palette the page actually paints with: the document attribute the
   * palette cards' hover preview writes ahead of any preference (settings-tab-appearance.ts).
   * The stylesheets gate on that attribute alone, so the renderer must answer
   * the same value — the preview flipping the document to the host hides the
   * canvas picture at once, and a shown marker left behind would tell the
   * glass scaling the wallpaper is still up (theme/material.css).
   */
  const effectivePalette = () => document.body.getAttribute(PALETTE_ATTR) ?? readPrefs().palette

  /** One amount as the document carries it right now — a slider's draft custom property outranks the stored preference. */
  const wallpaperAmount = (name: string, fallback: number) => {
    const parsed = Number.parseFloat(getComputedStyle(document.body).getPropertyValue(name))
    return Number.isFinite(parsed) ? parsed : fallback
  }

  /**
   * The veil colour the stylesheet's gradient layer paints over the html image
   * (theme/wallpaper.css's math). The surface opacity scales the veil with the
   * same factor the shell's fills take: under a wallpaper the dial is how much
   * of the picture reaches the reader, the way it is how much of the acrylic
   * backdrop reaches them in the bare window.
   * The ground references the accent symbolically because it resolves on the
   * document element, where the sample is written: the veil tints the moment
   * the sample lands, with no repaint, and falls back to the bare canvas
   * while none stands.
   */
  const veilColor = () => {
    const prefs = readPrefs()
    const canvas = getComputedStyle(document.body).getPropertyValue('--dsh-deepcraft-canvas').trim() || 'transparent'
    const visibility = wallpaperAmount('--dsh-deepcraft-wallpaper-visibility', prefs.wallpaperVisibility)
    const cap = prefs.wallpaperLite ? Math.min(visibility, 0.6) : Math.min(visibility, 1)
    // No variable stands at 100: the missing answer is the dial's full value.
    const opacity = wallpaperAmount(BACKGROUND_OPACITY_VAR, 1)
    return `color-mix(in srgb, color-mix(in srgb, ${canvas} 88%, var(--dsh-deepcraft-wallpaper-accent, ${canvas}) 12%) ${(1 - cap) * opacity * 100}%, transparent)`
  }

  /**
   * Repaint only the veil of an image the paint ledger says stands: the held
   * image or one still decoding, never the video branch (a video retires the
   * ledger). The html background is the one ground tokens cannot repaint on
   * their own, so a light/dark flip or the opacity dial lands here; the bitmap,
   * the downloads and the video are untouched.
   */
  const refreshVeil = () => {
    if (paint.standing() === null) return
    document.documentElement.style.setProperty(VEIL_PROPERTY, veilColor())
  }

  const bakeCache = createBakeCache()

  /** The bitmap copy of one bake, with its treatment and blur painted in. */
  const bakeBitmap = (img: HTMLImageElement, blur: number, filter: string): Promise<Blob> =>
    new Promise((resolve, reject) => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (ctx === null) throw new Error('canvas 2d unavailable')
        const parts: string[] = []
        const treatment = FILTER_CSS[filter] ?? 'none'
        if (treatment !== 'none') parts.push(treatment)
        // The blur's equivalent grows with the natural size against the
        // painted size because the sheet's filter reads CSS pixels.
        if (blur > 0) parts.push(`blur(${blur * (img.naturalWidth / Math.max(window.innerWidth, 1))}px)`)
        ctx.filter = parts.length === 0 ? 'none' : parts.join(' ')
        ctx.drawImage(img, 0, 0)
        canvas.toBlob(blob => {
          if (blob === null) reject(new Error('canvas toBlob returned null'))
          else resolve(blob)
        }, 'image/webp')
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })

  /**
   * A filter and a blur are baked into one bitmap copy: a background image
   * cannot be filtered alone. The bake is keyed on its whole input — the
   * file's version, the treatment, the blur, and the window width the blur
   * scales against, bucketed so a small drag still hits — and the store
   * (`bake-cache.ts`) keeps it across page loads, so a restart replays the
   * bytes instead of the full-size filtered draw.
   */
  const processToUrl = (file: WallpaperFile, blur: number, filter: string): Promise<string> =>
    decodeImage(file.url, 'wallpaper image failed to decode').then(img => {
      const key = `${file.state.version}\t${filter}\t${blur}\t${img.naturalWidth}\t${Math.ceil(window.innerWidth / 64) * 64}`
      return bakeCache.read(key).then(cached => {
        if (dead) throw new Error('wallpaper feature retired')
        if (cached !== null) return URL.createObjectURL(cached)
        return bakeBitmap(img, blur, filter).then(blob => {
          bakeCache.write(key, blob)
          return URL.createObjectURL(blob)
        })
      })
    })

  /**
   * Show an outgoing picture one fade long, over the canvas already carrying
   * the new one: the body's own layer sits above the html background, so the
   * old picture dissolves into the new without a bare-canvas frame in
   * between. A video mounts into the same layer, so a picture fading over it
   * lands on top by document order. The element is a div and carries the
   * picture as a background with the veil layered over it: the layer's own
   * rules gate on img/video, and the outgoing copy must look like the veiled
   * canvas it stood in for, not a second picture at full brightness.
   */
  /** The ghosts a surfaces wipe already revoked: settling their fades must not revoke the same blob again. */
  const clearedGhosts = new WeakSet<Element>()

  const fadeOut = (url: string) => {
    if (motionReduced()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url)
      return
    }
    const ghost = document.createElement('div')
    ghost.dataset.src = url
    const veil = document.documentElement.style.getPropertyValue(VEIL_PROPERTY)
    ghost.style.backgroundImage = `${veil === '' ? '' : `linear-gradient(${veil} 0 0), `}url("${url.replace(/["\\]/g, '\\$&')}")`
    ghost.style.backgroundSize = '100% 100%, cover'
    ghost.style.backgroundPosition = 'center'
    layer.appendChild(ghost)
    mountLayer()
    // On a layer wipe mid-fade the animation cancels; the blob and the
    // mount still clean up exactly once. The wipe marks the ghosts whose
    // blobs it revoked, and a settle that finds its ghost marked leaves the
    // revocation to it — the same blob revoked twice is what this settles.
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      ghost.remove()
      if (url.startsWith('blob:') && !clearedGhosts.has(ghost)) URL.revokeObjectURL(url)
      if (video === null && layer.childElementCount === 0 && mounted) {
        layer.remove()
        mounted = false
      }
    }
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: motionMs('--dsh-deepcraft-duration-fade'),
      easing: 'linear',
      fill: 'forwards',
    }).finished.then(done, done)
  }

  /** Take both wallpaper surfaces down: the html canvas, the body's layer and the tone over them. */
  const clearSurfaces = () => {
    // An image paint can still be decoding when the surfaces come down, and a
    // video can still be playing out its first frame: their settles and events
    // are retired with the rest, so the marker of whatever stands next is never
    // one late answer's to set or clear.
    paint.retire()
    videoLive = false
    tone.clear()
    document.documentElement.removeAttribute(WALLPAPER_MOUNT_ATTR)
    document.documentElement.style.removeProperty(IMAGE_PROPERTY)
    document.documentElement.style.removeProperty(VEIL_PROPERTY)
    document.body.removeAttribute(WALLPAPER_MEDIA_ATTR)
    document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
    if (paintedUrl !== null) {
      if (paintedUrl.startsWith('blob:')) URL.revokeObjectURL(paintedUrl)
      paintedUrl = null
    }
    // Keep a decoded frame for instant preview exit. An unfinished load may
    // fail while detached and gets a new element on the next entry.
    if (video !== null) {
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.error !== null) retireVideo()
      else video.pause()
    }
    for (const ghost of layer.querySelectorAll('div[data-src]')) {
      const src = ghost.getAttribute('data-src') ?? ''
      if (src.startsWith('blob:')) {
        // The fade's own settle can still arrive after this wipe; the mark
        // tells it the blob is already revoked (D12).
        clearedGhosts.add(ghost)
        URL.revokeObjectURL(src)
      }
      ghost.remove()
    }
    if (mounted) {
      layer.remove()
      mounted = false
    }
  }

  /**
   * Paint an image into the document canvas. The mount attribute, the veil and
   * the image go on together once the bitmap is ready, so a visibility or
   * canvas-colour change under the same file still repaints. The file decodes
   * before the page is marked as showing it — the bare handover includes it —
   * so a file that cannot be decoded never carries the shown marker the canvas
   * gates read. One ownership answer serves both settles: the mount, the marker
   * and the tone belong to the paint that is current, and a paint the page has
   * already left settles nothing however it ends (D12).
   */
  const paintImage = (file: WallpaperFile) => {
    const prefs = readPrefs()
    const blur = wallpaperAmount('--dsh-deepcraft-wallpaper-blur', prefs.wallpaperBlur)
    const filter = prefs.wallpaperFilter
    const key = `${file.state.version}:${filter}\t${blur}\t${prefs.wallpaperLite}`
    document.documentElement.style.setProperty(VEIL_PROPERTY, veilColor())
    if (paint.standing() !== key) {
      const token = paint.begin(key)
      /** Whether this paint still owns the surfaces: a newer paint, a video or a teardown retires it. */
      const owns = () => !dead && paint.owns(token)
      const bake = filter !== WALLPAPER_FILTER_NONE || (blur > 0 && !prefs.wallpaperLite)
      const urlPromise = bake
        ? processToUrl(file, prefs.wallpaperLite ? 0 : blur, filter)
        : decodeImage(file.url, 'wallpaper image failed to decode').then(() => file.url)
      void urlPromise.then(url => {
        const owned = owns()
        if (!owned || effectivePalette() === PALETTE_HOST) {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url)
          if (owned) clearSurfaces()
          return
        }
        const outgoing = paintedUrl
        paintedUrl = url
        document.documentElement.style.setProperty(IMAGE_PROPERTY, `url("${url.replace(/["\\]/g, '\\$&')}")`)
        document.documentElement.setAttribute(WALLPAPER_MOUNT_ATTR, 'image')
        // The shell's gates read what the page actually shows (D84): the
        // preference's source alone lies whenever a file is missing, a bake
        // fails, or the palette follows the host, and the canvas rules would
        // stand down over a bare picture that never came. The tone layer is
        // this paint's as well: a video taken down for it left the layer
        // clear, and the vignette returns with the picture it lies over. The
        // commit reads the preferences as they stand now rather than the ones
        // the paint started with: a vignette, grain or accent change mid-decode
        // leaves the bitmap's key unchanged, and the answer that lands must be
        // the current one.
        const settled = readPrefs()
        tone.sync(settled)
        document.body.setAttribute(WALLPAPER_SHOWN_ATTR, '')
        tone.extractFromImage(file.url)
        if (outgoing !== null && outgoing !== url) fadeOut(outgoing)
      }, () => {
        // A filter or blur pass that fails, or a file that cannot decode,
        // leaves the page without wallpaper rather than a broken half-state
        // (D12). The same ownership answers here as on success: a late
        // failure of a picture the page has already left — a filter switched
        // away and back, a source that moved to another file — must neither
        // clear the marker nor drop the tone of what stands in its place.
        if (!owns()) return
        paint.retire()
        if (paintedUrl !== null) {
          if (paintedUrl.startsWith('blob:')) URL.revokeObjectURL(paintedUrl)
          paintedUrl = null
        }
        document.documentElement.style.removeProperty(IMAGE_PROPERTY)
        document.documentElement.removeAttribute(WALLPAPER_MOUNT_ATTR)
        document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
        tone.clear()
      })
    }
  }

  /**
   * The video branch: the body's own layer holds one element, and the shown
   * marker and the veil over it follow the frame it actually has. The marker
   * is written when a frame is decoded and taken back the moment the file is
   * replaced or fails, so a video that cannot decode never tells the shell's
   * gates a wallpaper is up (D84); the stylesheet's veil is gated on the same
   * marker, so no mask lies over a picture that is not there yet.
   */
  const syncVideo = (file: WallpaperFile, prefs: Prefs) => {
    if (videoFailed) return
    // A video replaces any image paint outright, in flight or not: the retire
    // takes the paint's settles, success or failure, and the failure of a
    // picture already left behind never clears this video's marker.
    paint.retire()
    document.documentElement.removeAttribute(WALLPAPER_MOUNT_ATTR)
    document.documentElement.style.removeProperty(IMAGE_PROPERTY)
    document.documentElement.style.removeProperty(VEIL_PROPERTY)
    const outgoing = paintedUrl
    paintedUrl = null
    if (video !== null && (video.getAttribute('src') !== file.url || video.error !== null)) {
      // Each element owns one URL. Its events lose ownership when the file changes.
      retireVideo()
    }
    if (video === null) {
      // A new video has no frame. Clear readiness inherited from either an image or a video.
      document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
      tone.clear()
      const element = document.createElement('video')
      element.addEventListener('loadeddata', () => {
        if (dead || video !== element || !videoLive || effectivePalette() === PALETTE_HOST) return
        if (element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
        // The first frame is what the tone layer mounts on: its vignette and
        // grain belong over actual media, never over the bare canvas the
        // video's wait still shows. The layer is already mounted under the
        // tone root, so this sync only ever brings the tone back over it.
        tone.sync(readPrefs())
        document.body.setAttribute(WALLPAPER_SHOWN_ATTR, '')
        tone.extractFromVideo(element)
      })
      element.addEventListener('error', () => {
        if (video !== element || dead) return
        const wasLive = videoLive && effectivePalette() !== PALETTE_HOST
        const wasRestored = videoRestored
        retireVideo()
        if (!wasLive) return
        document.body.removeAttribute(WALLPAPER_MEDIA_ATTR)
        document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
        tone.clear()
        if (mounted && layer.childElementCount === 0) {
          layer.remove()
          mounted = false
        }
        // The browser can deliver a detached load's error after the frame was restored.
        // A new element gets one load in its place and holds no preview history.
        if (wasRestored) sync()
        else videoFailed = true
      })
      element.muted = true
      element.loop = true
      element.setAttribute('playsinline', '')
      element.src = file.url
      video = element
      layer.replaceChildren(element)
      element.load()
    } else if (!videoLive) {
      videoRestored = true
    }
    const element = video
    document.body.setAttribute(WALLPAPER_MEDIA_ATTR, 'video')
    videoLive = true
    // Video and tone share a z-index. Mount the video first so the tone lies over it.
    mountLayer()
    if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      // The frame is already there — a palette preview put the layer aside and
      // brought it back — so the marker returns at once and the sampled colour
      // is read again, since the tone went down with the surfaces.
      if (!document.body.hasAttribute(WALLPAPER_SHOWN_ATTR)) {
        tone.sync(prefs)
        tone.extractFromVideo(element)
      }
      document.body.setAttribute(WALLPAPER_SHOWN_ATTR, '')
    }
    // The ghost lands after the video in the layer, so it dissolves over it.
    if (outgoing !== null) fadeOut(outgoing)
    if (plays()) {
      // Autoplay can still be refused before the first gesture; the video
      // stays on its first frame, and the next state change tries again.
      void element.play().catch(() => undefined)
    } else {
      element.pause()
    }
  }

  /**
   * The image branch. A video standing on the page leaves before the still is
   * decoded: the marker, the media gate, the ghost canvas and the tone are
   * taken down together, so the wait for a bitmap — decoding, a filter bake, a
   * file the host half is still answering for — shows the ordinary canvas
   * rather than a veil over a picture that is not there.
   */
  const syncImage = (file: WallpaperFile) => {
    if (video !== null) {
      retireVideo()
      layer.replaceChildren()
      if (mounted) {
        layer.remove()
        mounted = false
      }
      // The paint that stood behind the video is retired with it, so the still
      // is painted even where its key is the one an earlier image carried.
      paint.retire()
      document.body.removeAttribute(WALLPAPER_MEDIA_ATTR)
      document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
      document.documentElement.removeAttribute(WALLPAPER_MOUNT_ATTR)
      document.documentElement.style.removeProperty(IMAGE_PROPERTY)
      document.documentElement.style.removeProperty(VEIL_PROPERTY)
      tone.clear()
    }
    paintImage(file)
  }

  /** Ask the host half for the custom file's truth again and hold all painting until it lands. */
  const beginStatusRead = () => {
    const flight = loadWallpaper(true)
    statusFlight = flight
    void flight.then(() => {
      // Only the read that still owns the wait releases it: a switch away
      // from `custom` (or a newer entry into it) has already replaced it.
      if (statusFlight !== flight) return
      statusFlight = null
      sync()
    }, (error: unknown) => {
      // The host half did not answer: the truth is failed in
      // shared/custom-wallpaper.ts, so no sync can paint the cached file, but
      // the surfaces must still settle — the flight never blocks again — and
      // the failure is reported once at this feature's boundary (D12), since
      // the canvas itself cannot say it.
      reportError(error)
      if (statusFlight !== flight) return
      statusFlight = null
      sync()
    })
  }

  const sync = () => {
    if (dead) return
    const prefs = readPrefs()
    if (prefs.wallpaperSource !== lastSource) {
      lastSource = prefs.wallpaperSource
      if (lastSource === WALLPAPER_CUSTOM) {
        // Retire the previous source before looking up the custom file.
        clearSurfaces()
        beginStatusRead()
        return
      }
      statusFlight = null
      if (lastSource === WALLPAPER_GALLERY) loadGallery('enter')
    }
    // A palette preview can ask for teardown while a status read is pending.
    if (effectivePalette() === PALETTE_HOST) {
      clearSurfaces()
      return
    }
    if (statusFlight !== null && prefs.wallpaperSource === WALLPAPER_CUSTOM) return
    const next = currentFile(prefs)
    if (next?.url !== current?.url) videoFailed = false
    current = next
    if (current === null) {
      clearSurfaces()
      return
    }
    // The tone answers the amounts wherever they change, but its layer mounts
    // only over actual media (the shown marker): before the first frame of a
    // video the canvas is the ordinary one, and the vignette has nothing to
    // lie over.
    if (document.body.hasAttribute(WALLPAPER_SHOWN_ATTR)) tone.sync(prefs)
    if (current.state.video === true) syncVideo(current, prefs)
    else syncImage(current)
  }

  const offWallpaper = subscribeWallpaper((_file, readError) => {
    if (readError === null) videoFailed = false
    sync()
  })
  const offGallery = subscribeGallery(() => {
    if (readPrefs().wallpaperSource === WALLPAPER_GALLERY) sync()
  })
  const offPrefs = subscribePrefs(sync)
  const onVisibility = () => sync()
  document.addEventListener('visibilitychange', onVisibility)
  // The amount sliders preview through the body's own custom properties
  // before their preference lands; an image's veil and blurred bitmap are
  // baked from the stored value, so a live draft must repaint them itself.
  // The palette attribute joins the watch: the palette cards' hover preview
  // writes it ahead of any preference, and the video or image standing on the
  // page must answer the flip the moment the document says "follow the host".
  const offDraft = subscribeMutations(document.body, {
    attributes: true,
    attributeFilter: ['style', PALETTE_ATTR, DARK_THEME_ATTRIBUTE],
    attributeOldValue: true,
  }, records => {
    if (records.some(record => record.attributeName === PALETTE_ATTR)) {
      sync()
      return
    }
    // One style snapshot for the batch, and only when the batch carries one:
    // without a style record there is no before to compare, and the empty
    // snapshot would read every current custom property as a fresh change.
    // The earliest record's old value against the document as it stands now
    // keeps a batch carrying both a theme flip and a blur change on the
    // re-bake path.
    const style = records.find(record => record.attributeName === 'style')
    if (style !== undefined) {
      const before = style.oldValue ?? ''
      const after = document.body.getAttribute('style') ?? ''
      const pick = (text: string, name: string) => new RegExp(`${name}\\s*:\\s*([^;]+)`).exec(text)?.[1]?.trim() ?? ''
      const changed = (name: string) => pick(before, name) !== pick(after, name)
      if (changed('--dsh-deepcraft-wallpaper-blur')) {
        sync()
        return
      }
      // Visibility only feeds the veil's mix (paintImage bakes blur and the
      // treatment alone), and the opacity dial scales the same mix, so both
      // repaint the ground without a bitmap, a video or a re-read.
      if (changed('--dsh-deepcraft-wallpaper-visibility') || changed(BACKGROUND_OPACITY_VAR)) {
        refreshVeil()
        return
      }
    }
    // The host's own light/dark flip changes the canvas colour the veil is
    // mixed from; the stylesheet cannot answer an html background on its own.
    if (records.some(record => record.attributeName === DARK_THEME_ATTRIBUTE)) refreshVeil()
  })
  sync()

  return () => {
    dead = true
    statusFlight = null
    paint.retire()
    videoLive = false
    offWallpaper()
    offGallery()
    offPrefs()
    offDraft()
    document.removeEventListener('visibilitychange', onVisibility)
    retireVideo()
    clearSurfaces()
    tone.dispose()
    bakeCache.dispose()
    layer.remove()
  }
}
