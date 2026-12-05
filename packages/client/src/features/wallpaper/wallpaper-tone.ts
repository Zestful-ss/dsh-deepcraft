import { PALETTE_HOST, WALLPAPER_BUILTIN, WALLPAPER_CUSTOM } from '../../constants'
import type { Prefs } from '../../constants'

/**
 * The wallpaper's tone layer: the picture's dominant colour, and the vignette
 * and grain drawn over it. An image is decoded a second time at sample size
 * because the painted bitmap may be a filtered copy; a video is sampled once
 * its first frame arrives. A tainted sample canvas or a failed decode drops
 * this optional layer alone, which is where its error may stop (D12).
 */

const SAMPLE_SIZE = 24
const ACCENT_PROPERTY = '--dsh-deepcraft-wallpaper-accent'
const ACCENT_RGB_PROPERTY = '--dsh-deepcraft-wallpaper-accent-rgb'
const VIGNETTE_PROPERTY = '--dsh-deepcraft-wallpaper-vignette'
const GRAIN_PROPERTY = '--dsh-deepcraft-wallpaper-grain'

interface AccentColor {
  r: number
  g: number
  b: number
}

/** The public handle of one wallpaper tone layer. */
export interface WallpaperTone {
  sync(prefs: Prefs): void
  extractFromImage(url: string): void
  extractFromVideo(video: HTMLVideoElement): void
  clear(): void
  dispose(): void
}

/**
 * One 24x24 sample's dominant colour: transparent, near-black and near-white
 * pixels stay out, and the rest counts by how saturated it is, so a large
 * washed-out area does not drown the colour the eye reads as the picture's.
 */
function dominantColor(data: Uint8ClampedArray): AccentColor | null {
  let red = 0
  let green = 0
  let blue = 0
  let weight = 0
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255
    if (alpha < 0.2) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const lightness = (max + min) / 510
    if (lightness < 0.1 || lightness > 0.9) continue
    const saturation = max === 0 ? 0 : (max - min) / max
    const share = alpha * (0.2 + saturation)
    red += r * share
    green += g * share
    blue += b * share
    weight += share
  }
  if (weight === 0) return null
  return { r: Math.round(red / weight), g: Math.round(green / weight), b: Math.round(blue / weight) }
}

/** One `#rrggbb` string; the `-rgb` property carries the same colour as `r g b` for alpha mixes. */
function hexOf(color: AccentColor) {
  return `#${[color.r, color.g, color.b].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}

export function createWallpaperTone(): WallpaperTone {
  const root = document.createElement('div')
  root.setAttribute('data-dsh-deepcraft-wallpaper-tone', '')
  root.setAttribute('aria-hidden', 'true')
  const vignette = document.createElement('div')
  vignette.className = 'dsh-deepcraft-wallpaper-tone-vignette'
  const grain = document.createElement('div')
  grain.className = 'dsh-deepcraft-wallpaper-tone-grain'
  root.append(vignette, grain)

  let prefs: Prefs | null = null
  let accent: AccentColor | null = null
  let generation = 0
  let dead = false

  /** Take both accent properties off the document; the sampled colour stays in `accent`. */
  const removeAccent = () => {
    document.documentElement.style.removeProperty(ACCENT_PROPERTY)
    document.documentElement.style.removeProperty(ACCENT_RGB_PROPERTY)
  }

  /** Drop the sampled colour and its properties together. */
  const clearAccent = () => {
    accent = null
    removeAccent()
  }

  const writeAccent = () => {
    if (dead || accent === null || prefs === null || !prefs.wallpaperAccent) return
    document.documentElement.style.setProperty(ACCENT_PROPERTY, hexOf(accent))
    document.documentElement.style.setProperty(ACCENT_RGB_PROPERTY, `${accent.r} ${accent.g} ${accent.b}`)
  }

  const clear = () => {
    generation += 1
    clearAccent()
    root.remove()
    document.body.removeAttribute('data-dsh-deepcraft-wallpaper-tone')
  }

  /** Draw one source into the small canvas and read its colour back; a tainted canvas throws here. */
  const sample = (source: CanvasImageSource) => {
    const canvas = document.createElement('canvas')
    canvas.width = SAMPLE_SIZE
    canvas.height = SAMPLE_SIZE
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) return null
    context.drawImage(source, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
    return dominantColor(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data)
  }

  const sync = (next: Prefs) => {
    if (dead) return
    prefs = next
    document.body.style.setProperty(VIGNETTE_PROPERTY, String(next.wallpaperVignette))
    document.body.style.setProperty(GRAIN_PROPERTY, String(next.wallpaperGrain))
    if (next.wallpaperAccent) writeAccent()
    else removeAccent()
    const wallpapered = next.wallpaperSource === WALLPAPER_CUSTOM || next.wallpaperSource === WALLPAPER_BUILTIN
    if (next.palette === PALETTE_HOST || !wallpapered) {
      clear()
      return
    }
    // Both the tone and a video's layer sit at z-index -1 among the body's
    // children; appending again keeps the tone after whatever mounted last,
    // and the body's marker lets the sheet make it a stacking context. The
    // guard keeps an idle pass from re-ordering the tree: a re-append is a
    // mutation pair the shared observer counts (D40).
    if (root.parentNode !== document.body || root.nextSibling !== null) document.body.appendChild(root)
    document.body.setAttribute('data-dsh-deepcraft-wallpaper-tone', '')
  }

  const extractFromImage = (url: string) => {
    const at = ++generation
    clearAccent()
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (dead || at !== generation) return
      try {
        const color = sample(image)
        if (color === null) return
        accent = color
        writeAccent()
      } catch {
        // A cross-origin picture taints the sample canvas. The accent is one
        // optional effect, so its absence may stop at this boundary (D12).
        clearAccent()
      }
    }
    image.onerror = () => {
      if (!dead && at === generation) clearAccent()
    }
    image.src = url
  }

  const extractFromVideo = (video: HTMLVideoElement) => {
    const at = ++generation
    clearAccent()
    if (dead || video.readyState < 2 || video.videoWidth === 0) return
    try {
      const color = sample(video)
      if (color === null) return
      accent = color
      writeAccent()
    } catch {
      // A cross-origin video frame taints the sample canvas; the accent drops out alone (D12).
      clearAccent()
    }
  }

  return {
    sync,
    extractFromImage,
    extractFromVideo,
    clear,
    dispose() {
      dead = true
      clear()
      document.body.style.removeProperty(VIGNETTE_PROPERTY)
      document.body.style.removeProperty(GRAIN_PROPERTY)
    },
  }
}
