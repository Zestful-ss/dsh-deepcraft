import { observeSize } from '@dsh-deepcraft/engine/bus'
import { cacheFirstMatch } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './hero-horizon.manifest'

// The column owns the layer across both phases. The cells animate in CSS so
// their motion never keeps the page's frame scheduler from settling (D66).
const HORIZON_ATTR = 'data-dsh-deepcraft-horizon'
/** The host's center column, which the parts pass marks inside the root slot. */
const COLUMN_SELECTOR = '[data-dsh-deepcraft-part~="center-column"]'
/** The grid's pitch and the type size drawn in it, in CSS pixels. */
const CELL_W = 22
const CELL_H = 24
/** The most cells one rebuild makes, so a very large window stays cheap. */
const MAX_CELLS = 6144
const DIGITS = '0123456789'
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** How many of the field's cells read as digits rather than letters. */
const DIGIT_RATIO = 0.3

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
/** The cloud brightness from which a cell joins the drifting part of the field. */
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

export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let host: HTMLElement | null = null
  let layer: HTMLElement | null = null
  let grid: HTMLElement | null = null
  let stopSize: (() => void) | null = null
  let alive = true
  let columns = 0
  let rows = 0

  /** Build the glyph grid for the column's current box; the stylesheet times each cell off its own index. */
  function buildGrid() {
    if (grid === null || host === null) return
    const box = host.getBoundingClientRect()
    const nextColumns = Math.max(1, Math.min(Math.ceil(box.width / CELL_W), Math.ceil(MAX_CELLS / Math.ceil(box.height / CELL_H))))
    const nextRows = Math.max(1, Math.ceil(box.height / CELL_H))
    if (nextColumns === columns && nextRows === rows) return
    columns = nextColumns
    rows = nextRows
    const fragment = document.createDocumentFragment()
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < nextColumns; column += 1) {
        const cell = document.createElement('span')
        const cloud = cloudAt(column, row)
        // Only the bright patches drift: an animation on every cell would give
        // the whole field its own compositing work for valleys meant to stand
        // still, and one span per cell keeps a large column cheap to build.
        const live = cloud >= LIVE_CLOUD
        cell.className = live
          ? 'dsh-deepcraft-horizon-glyph dsh-deepcraft-horizon-glyph-live'
          : 'dsh-deepcraft-horizon-glyph'
        cell.style.setProperty('--dsh-deepcraft-horizon-cell-alpha', cloud.toFixed(2))
        const digit = hash(column * 7 + row * 13, row * 11 + column * 3) < DIGIT_RATIO
        cell.textContent = digit
          ? DIGITS[Math.floor(hash(column * 131, row * 197) * DIGITS.length)]
          : LETTERS[Math.floor(hash(column * 131 + 7, row * 197 + 3) * LETTERS.length)]
        if (live) {
          // Two indices the stylesheet turns into a delay and a phase: a
          // diagonal wave, so neighbouring cells never rise together.
          cell.style.setProperty('--dsh-deepcraft-horizon-column', String(column))
          cell.style.setProperty('--dsh-deepcraft-horizon-row', String(row))
        }
        fragment.appendChild(cell)
      }
    }
    grid.replaceChildren(fragment)
    grid.style.setProperty('--dsh-deepcraft-horizon-columns', String(nextColumns))
    grid.style.setProperty('--dsh-deepcraft-horizon-rows', String(nextRows))
  }

  function detach() {
    if (stopSize !== null) stopSize()
    stopSize = null
    layer?.remove()
    layer = null
    grid = null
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
    grid = document.createElement('span')
    grid.className = 'dsh-deepcraft-horizon-grid'
    node.appendChild(grid)
    layer = node
    next.prepend(node)
    stopSize = observeSize(next, () => { buildGrid() })
    buildGrid()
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
    // The layer hangs off the center column, and its grid rebuild is the size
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
