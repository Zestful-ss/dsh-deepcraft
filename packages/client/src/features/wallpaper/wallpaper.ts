import { PALETTE_ATTR, QUIET_ATTR, WALLPAPER_BUILTIN, WALLPAPER_FILTER_COOL, WALLPAPER_FILTER_MONO, WALLPAPER_FILTER_NONE, WALLPAPER_FILTER_WARM, WALLPAPER_MEDIA_ATTR, WALLPAPER_MOUNT_ATTR, WALLPAPER_MOTION_DYNAMIC, WALLPAPER_SHOWN_ATTR } from '../../constants'
import { PALETTE_HOST } from '@dsh-deepcraft/contracts/prefs'
import { WALLPAPERS } from 'virtual:dsh-deepcraft/generated'
import { motionReduced, readPrefs, subscribePrefs } from '../../core/prefs'
import { motionMs } from '../../shared/motion'
import { loadWallpaper, readWallpaper, subscribeWallpaper } from '../../shared/custom-wallpaper'
import { decodeImage } from '../../shared/body-mount'
import { subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { createWallpaperTone } from './wallpaper-tone'
import { createBakeCache } from './bake-cache'
import type { WallpaperFile } from '../../shared/custom-wallpaper'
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
 * It installs while `wallpaperSource` is `custom` or `builtin` (the manifest's
 * live switch, D72); both surfaces stay bare while the host half holds no
 * file, no bundled pick is stored, or the palette follows the host (the
 * stylesheet's own gates paint nothing then either).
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
  let paintedKey: string | null = null
  let paintedUrl: string | null = null
  let paintSeq = 0
  const tone = createWallpaperTone()

  /** Whether the video plays right now: the reader's choices plus the page's own visibility. */
  const plays = () =>
    current?.state.video === true
      && readPrefs().wallpaperMotion === WALLPAPER_MOTION_DYNAMIC
      && !readPrefs().wallpaperLite
      && !motionReduced()
      && document.visibilityState === 'visible'

  /** The media the layer paints: the bundled pick while the source is `builtin`, the reader's own file otherwise. */
  const currentFile = (): WallpaperFile | null => {
    const prefs = readPrefs()
    if (prefs.wallpaperSource === WALLPAPER_BUILTIN) {
      const wallpaper = WALLPAPERS[prefs.wallpaperBuiltinId]
      if (wallpaper === undefined) return null
      return { state: { type: wallpaper.video ? 'video/mp4' : 'image/webp', version: wallpaper.url, video: wallpaper.video }, url: wallpaper.url }
    }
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
   */
  const veilColor = () => {
    const prefs = readPrefs()
    const canvas = getComputedStyle(document.body).getPropertyValue('--dsh-deepcraft-canvas').trim() || 'transparent'
    const visibility = wallpaperAmount('--dsh-deepcraft-wallpaper-visibility', prefs.wallpaperVisibility)
    const cap = prefs.wallpaperLite ? Math.min(visibility, 0.6) : Math.min(visibility, 1)
    const opacity = wallpaperAmount('--dsh-deepcraft-background-opacity', prefs.backgroundOpacity / 100)
    return `color-mix(in srgb, ${canvas} ${(1 - cap) * opacity * 100}%, transparent)`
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
    if (!mounted) {
      document.body.appendChild(layer)
      mounted = true
    }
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
    // An image paint can still be decoding when the surfaces come down; its
    // settles are retired with the rest, so the marker of whatever stands next
    // is never one late failure's to clear.
    paintSeq += 1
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
    paintedKey = null
    if (video !== null) video.pause()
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
      // A detached video keeps decoding unless it is told to stop.
      layer.remove()
      mounted = false
    }
  }

  /**
   * Paint an image into the document canvas. The mount attribute, the veil and
   * the image go on together each sync, so a visibility or canvas-colour change
   * under the same file still repaints. The file decodes before the page is
   * marked as showing it — the bare handover includes it — so a file that
   * cannot be decoded never carries the shown marker the canvas gates read.
   */
  const paintImage = (file: WallpaperFile) => {
    const prefs = readPrefs()
    const blur = wallpaperAmount('--dsh-deepcraft-wallpaper-blur', prefs.wallpaperBlur)
    const filter = prefs.wallpaperFilter
    const key = `${file.state.version}:${filter}\t${blur}\t${prefs.wallpaperLite}`
    document.documentElement.style.setProperty(VEIL_PROPERTY, veilColor())
    if (key !== paintedKey) {
      paintedKey = key
      const seq = ++paintSeq
      const bake = filter !== WALLPAPER_FILTER_NONE || (blur > 0 && !prefs.wallpaperLite)
      const urlPromise = bake
        ? processToUrl(file, prefs.wallpaperLite ? 0 : blur, filter)
        : decodeImage(file.url, 'wallpaper image failed to decode').then(() => file.url)
      void urlPromise.then(url => {
        if (dead || seq !== paintSeq || paintedKey !== key) {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url)
          return
        }
        const outgoing = paintedUrl
        paintedUrl = url
        document.documentElement.style.setProperty(IMAGE_PROPERTY, `url("${url.replace(/["\\]/g, '\\$&')}")`)
        document.documentElement.setAttribute(WALLPAPER_MOUNT_ATTR, 'image')
        // The shell's gates read what the page actually shows (D84): the
        // preference's source alone lies whenever a file is missing, a bake
        // fails, or the palette follows the host, and the canvas rules would
        // stand down over a bare picture that never came.
        document.body.setAttribute(WALLPAPER_SHOWN_ATTR, '')
        tone.extractFromImage(file.url)
        if (outgoing !== null && outgoing !== url) fadeOut(outgoing)
      }, () => {
        // A filter or blur pass that fails, or a file that cannot decode,
        // leaves the page without wallpaper rather than a broken half-state
        // (D12). The key is what the settle still belongs to: a newer paint —
        // or the video branch, which bumps the paint sequence — retires the
        // key, and a late failure of a picture the page already left must not
        // clear the marker of what stands in its place.
        if (paintedKey === key) {
          paintedKey = null
          document.documentElement.style.removeProperty(IMAGE_PROPERTY)
          document.documentElement.removeAttribute(WALLPAPER_MOUNT_ATTR)
          document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
          tone.clear()
        }
      })
    }
  }

  const sync = () => {
    if (dead) return
    const prefs = readPrefs()
    // The feature stays installed across the builtin↔custom switch, so the
    // cached answer can predate a file dropped through the file route: a
    // switch into `custom` re-reads the host half once.
    if (prefs.wallpaperSource !== lastSource) {
      lastSource = prefs.wallpaperSource
      if (prefs.wallpaperSource !== WALLPAPER_BUILTIN) {
        void loadWallpaper(true).then(sync)
        return
      }
    }
    current = currentFile()
    const palette = effectivePalette()
    const mountsVideo = current !== null && current.state.video === true && palette !== PALETTE_HOST
    document.body.setAttribute(WALLPAPER_MEDIA_ATTR, mountsVideo ? 'video' : '')
    if (current === null || palette === PALETTE_HOST) {
      clearSurfaces()
      return
    }
    tone.sync(prefs)
    if (current.state.video === true) {
      // A video replaces any image paint outright, in flight or not: the bump
      // retires the paint's settles, success or failure, and the failure of a
      // picture already left behind never clears this video's marker.
      paintSeq += 1
      document.documentElement.removeAttribute(WALLPAPER_MOUNT_ATTR)
      document.documentElement.style.removeProperty(IMAGE_PROPERTY)
      document.documentElement.style.removeProperty(VEIL_PROPERTY)
      const outgoing = paintedUrl
      paintedUrl = null
      paintedKey = null
      if (video === null) {
        const element = document.createElement('video')
        // The shown marker follows the first decoded frame: a file the video
        // cannot decode never tells the shell's gates a wallpaper is up, and
        // an error arriving late takes the marker back — but only while the
        // element is still the one the layer plays, so a replaced video's
        // late error cannot unmark the picture that took its place.
        element.addEventListener('loadeddata', () => {
          if (!dead && video === element) {
            document.body.setAttribute(WALLPAPER_SHOWN_ATTR, '')
            tone.extractFromVideo(element)
          }
        })
        element.addEventListener('error', () => {
          if (!dead && video === element) {
            // The frame the layer showed for the file is gone with the
            // marker; the veil is what a broken source keeps from the shell.
            document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
            tone.clear()
            video = null
            element.remove()
          }
        })
        video = element
        layer.replaceChildren(video)
      }
      if (video.getAttribute('src') !== current.url) {
        document.body.removeAttribute(WALLPAPER_SHOWN_ATTR)
        video.muted = true
        video.loop = true
        video.setAttribute('playsinline', '')
        video.src = current.url
        video.load()
      } else if (video.readyState >= 2) {
        document.body.setAttribute(WALLPAPER_SHOWN_ATTR, '')
      }
      if (!mounted) {
        document.body.appendChild(layer)
        mounted = true
        // Both the layer and the tone sit at z-index -1; appending the tone
        // again keeps it after the video it covers.
        tone.sync(prefs)
      }
      // The ghost lands after the video in the layer, so it dissolves over it.
      if (outgoing !== null) fadeOut(outgoing)
      if (plays()) {
        // Autoplay can still be refused before the first gesture; the video
        // stays on its first frame, and the next state change tries again.
        void video.play().catch(() => undefined)
      } else {
        video.pause()
      }
      return
    }
    if (video !== null) {
      video.pause()
      video = null
      layer.replaceChildren()
    }
    if (mounted) {
      layer.remove()
      mounted = false
    }
    paintImage(current)
  }

  const offWallpaper = subscribeWallpaper(sync)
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
    attributeFilter: ['style', PALETTE_ATTR],
    attributeOldValue: true,
  }, records => {
    if (records.some(record => record.attributeName === PALETTE_ATTR)) {
      sync()
      return
    }
    if (records.some(record => {
      const before = record.oldValue ?? ''
      const after = document.body.getAttribute('style') ?? ''
      const pick = (style: string, name: string) => new RegExp(`${name}\\s*:\\s*([^;]+)`).exec(style)?.[1]?.trim() ?? ''
      return pick(before, '--dsh-deepcraft-wallpaper-visibility') !== pick(after, '--dsh-deepcraft-wallpaper-visibility')
        || pick(before, '--dsh-deepcraft-wallpaper-blur') !== pick(after, '--dsh-deepcraft-wallpaper-blur')
    })) sync()
  })
  // A fresh read: the feature installs and retires with the source switch, so a
  // "no file" cached by an earlier install must not outlive the file the reader
  // uploaded in between.
  void loadWallpaper(true).then(sync)

  return () => {
    dead = true
    paintSeq += 1
    offWallpaper()
    offPrefs()
    offDraft()
    document.removeEventListener('visibilitychange', onVisibility)
    if (video !== null) video.pause()
    clearSurfaces()
    tone.dispose()
    bakeCache.dispose()
    layer.remove()
  }
}
