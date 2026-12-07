import { observeSize } from '@dsh-deepcraft/engine/bus'
import { cacheFirstMatch } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './hero-horizon.manifest'

const HORIZON_ATTR = 'data-dsh-deepcraft-horizon'
/** The host's center column, which the parts pass marks inside the root slot. */
const COLUMN_SELECTOR = '[data-dsh-deepcraft-part~="center-column"]'
/** The grid's pitch and the type size drawn in it, in CSS pixels. */
const CELL_W = 22
const CELL_H = 24
/** The most cells one rebuild paints, so a very large window stays cheap. */
const MAX_CELLS = 6144
/** The canvas's pixel density is capped: the texture is a background, not type to be read. */
const MAX_DPR = 1.5
const DIGITS = '0123456789'
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** How many of the field's cells read as digits rather than letters. */
const DIGIT_RATIO = 0.3
/** The sparse live sparks: single glyphs each in their own compositing layer, so their opacity animation repaints one cell and never the field. */
const TWINKLES = 24

/** A stable pseudo-random reading for one cell, so a rebuild draws the same field. */
function hash(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smoothed value noise, and three octaves of it: the cloud the field's brightness is cut from. */
function valueNoise(x: number, y: number) {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const top = hash(x0, y0) + (hash(x0 + 1, y0) - hash(x0, y0)) * sx
  const bottom = hash(x0, y0 + 1) + (hash(x0 + 1, y0 + 1) - hash(x0, y0 + 1)) * sx
  return top + (bottom - top) * sy
}

function fractalNoise(x: number, y: number) {
  return (valueNoise(x, y) * 4 + valueNoise(x * 2.1 + 7, y * 2.1 + 3) * 2 + valueNoise(x * 4.3 + 13, y * 4.3 + 11)) / 7
}

/** The cloud scale and coverage of the field's brightness, and the floor its valleys keep. */
const CLOUD_SCALE = 7
const CLOUD_FLOOR = 0.22
/** The cloud brightness from which a cell may host a live spark. */
const LIVE_CLOUD = 0.78

/**
 * How bright one cell stands: a smooth cloud, so the field reads as patches of
 * light over a dark ground rather than an even wash. The reference's own
 * `cloudClear` keeps the same floor and softness.
 */
function cloudAt(column: number, row: number) {
  const noise = fractalNoise(column / CLOUD_SCALE, row / CLOUD_SCALE)
  const soft = Math.max(0, Math.min(1, (noise - 0.5) / 0.34 + 0.5))
  return CLOUD_FLOOR + (1 - CLOUD_FLOOR) * soft * soft * (3 - 2 * soft)
}

/**
 * The field is one canvas painted once per rebuild, worn as a mask over a
 * plain coloured layer: an element per glyph would put hundreds of running
 * opacity animations on the page, and opacity on plain spans is not composited
 * — each one forces the whole shared paint layer of the field to rasterize
 * again every frame, which is what made streaming drop frames. The motion
 * survives on the compositor alone: a drifting light band crossing the field,
 * plus a sparse few live sparks, each tiny enough to rasterize in isolation.
 */
export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let host: HTMLElement | null = null
  let layer: HTMLElement | null = null
  let maskLayer: HTMLElement | null = null
  let sparkLayer: HTMLElement | null = null
  let maskUrl: string | null = null
  let stopSize: (() => void) | null = null
  let alive = true
  let columns = 0
  let rows = 0

  function releaseMask() {
    if (maskUrl !== null) URL.revokeObjectURL(maskUrl)
    maskUrl = null
  }

  /** Paint the glyph field into one canvas and hand it to the mask layer; the stylesheet colours it through the mask. */
  function buildField() {
    if (host === null || maskLayer === null || sparkLayer === null) return
    const box = host.getBoundingClientRect()
    const nextRows = Math.max(1, Math.ceil(box.height / CELL_H))
    const nextColumns = Math.max(1, Math.min(Math.ceil(box.width / CELL_W), Math.ceil(MAX_CELLS / nextRows)))
    if (nextColumns === columns && nextRows === rows) return
    columns = nextColumns
    rows = nextRows

    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(nextColumns * CELL_W * ratio)
    canvas.height = Math.ceil(nextRows * CELL_H * ratio)
    const pen = canvas.getContext('2d')
    if (pen === null) return
    pen.scale(ratio, ratio)
    // White at each cell's cloud alpha: the layer the mask covers carries the
    // palette's ink, so a palette or a theme change re-colours the field
    // without a repaint of the canvas.
    pen.fillStyle = '#fff'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = '11px ' + (getComputedStyle(maskLayer).fontFamily || 'monospace')
    const sparks: Array<{ column: number; row: number; glyph: string }> = []
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < nextColumns; column += 1) {
        const cloud = cloudAt(column, row)
        const digit = hash(column * 7 + row * 13, row * 11 + column * 3) < DIGIT_RATIO
        const glyph = digit
          ? DIGITS[Math.floor(hash(column * 131, row * 197) * DIGITS.length)]
          : LETTERS[Math.floor(hash(column * 131 + 7, row * 197 + 3) * LETTERS.length)]
        if (cloud >= LIVE_CLOUD && sparks.length < TWINKLES * 4) sparks.push({ column, row, glyph })
        pen.globalAlpha = cloud * (cloud >= LIVE_CLOUD ? 0.55 : 1)
        pen.fillText(glyph, column * CELL_W + CELL_W / 2, row * CELL_H + CELL_H / 2)
      }
    }
    pen.globalAlpha = 1

    canvas.toBlob((blob) => {
      if (!alive || blob === null) return
      releaseMask()
      maskUrl = URL.createObjectURL(blob)
      layer!.style.setProperty('--dsh-deepcraft-horizon-mask', `url("${maskUrl}")`)
    }, 'image/png')

    // The sparks: a sparse few bright cells, each in its own compositing layer
    // through will-change, so a spark's breath repaints its own glyph alone.
    const fragment = document.createDocumentFragment()
    for (let index = 0; index < TWINKLES && sparks.length > 0; index += 1) {
      const pick = sparks[Math.floor(hash(index * 17 + nextColumns, index * 29 + nextRows) * sparks.length)]
      const spark = document.createElement('span')
      spark.className = 'dsh-deepcraft-horizon-spark'
      spark.textContent = pick.glyph
      spark.style.left = `${pick.column * CELL_W}px`
      spark.style.top = `${pick.row * CELL_H}px`
      spark.style.setProperty('--dsh-deepcraft-horizon-spark-delay', `${(hash(index * 41, nextColumns + nextRows) * 2.4).toFixed(2)}s`)
      fragment.appendChild(spark)
    }
    sparkLayer.replaceChildren(fragment)
  }

  function detach() {
    if (stopSize !== null) stopSize()
    stopSize = null
    layer?.remove()
    layer = null
    maskLayer = null
    sparkLayer = null
    releaseMask()
    host?.removeAttribute(HORIZON_ATTR)
    host = null
    columns = 0
    rows = 0
  }

  function attach(next: HTMLElement) {
    detach()
    host = next
    next.setAttribute(HORIZON_ATTR, '')
    const node = document.createElement('span')
    node.className = 'dsh-deepcraft-horizon'
    node.setAttribute('aria-hidden', 'true')
    node.setAttribute('data-dsh-deepcraft-quiet', '')
    // Out of flow by construction, so the layer takes no room on a page whose
    // sheet is disabled: the skin adds no layout to the host (D81).
    node.style.position = 'absolute'
    node.style.inset = '0'
    node.style.pointerEvents = 'none'
    maskLayer = document.createElement('span')
    maskLayer.className = 'dsh-deepcraft-horizon-field'
    node.appendChild(maskLayer)
    const band = document.createElement('span')
    band.className = 'dsh-deepcraft-horizon-band'
    const bandLight = document.createElement('span')
    bandLight.className = 'dsh-deepcraft-horizon-band-light'
    band.appendChild(bandLight)
    node.appendChild(band)
    sparkLayer = document.createElement('span')
    sparkLayer.className = 'dsh-deepcraft-horizon-sparks'
    node.appendChild(sparkLayer)
    layer = node
    next.prepend(node)
    columns = 0
    rows = 0
    stopSize = observeSize(next, () => { buildField() })
    buildField()
  }

  /**
   * The pass's read phase: the column resolution is the one layout-adjacent
   * read sync does, so it lands here once and sync consumes it. A write
   * running without this frame's read (a reposition, the install pass) reads
   * the column itself — the answer expires with the sync that consumes it.
   */
  let measured: HTMLElement | null | undefined

  /** The column changed, or a host re-render dropped the layer: put it back without touching layout. */
  function sync() {
    if (!alive) return
    const next = measured === undefined ? findColumn() : measured
    measured = undefined
    if (next !== host) {
      if (next === null) detach()
      else attach(next)
    }
    if (host === null || layer === null) return
    if (layer.parentNode !== host) host.prepend(layer)
  }

  ui.heroHorizon = {
    measure() {
      if (!alive) return
      measured = findColumn()
    },
    sync,
    reposition() { sync() },
    // The layer hangs off the center column, and its field rebuild is the size
    // observer's own; nothing the sync reads lives inside the conversation
    // column (D40).
    skipOnContentOnly: true,
  }
  sync()

  return () => {
    alive = false
    detach()
    delete ui.heroHorizon
    // The finder's invalidating subscription pins its generation to the bus
    // while it lives (core/host.ts): the release keeps one document scan per
    // added batch off every generation the page reloads through.
    findColumn.release()
  }
}

/** The center column, kept while it stays the first match (the parts pass marks it inside the root slot). */
const findColumn = cacheFirstMatch<HTMLElement>(COLUMN_SELECTOR)
