import { observeSize, subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { cacheFirstMatch } from '@dsh-deepcraft/engine/host'
import { DARK_THEME_ATTRIBUTE } from '@dsh-deepcraft/contracts/dom'
import { PALETTE_ATTR } from '../../constants'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './hero-horizon.manifest'

/**
 * The conversation column's glyph field and its horizon (hero-horizon.css): one
 * absolutely positioned layer inside the center column, carrying a grid of
 * monospace glyphs and a glow along the column's bottom edge. The layer is the
 * column's own child, so it stands under the hero and under a running
 * conversation alike and never re-mounts when the phase flips.
 *
 * Nothing here runs a frame loop: the settle rule counts every
 * `requestAnimationFrame` the page asks for, and a loop would keep the page from
 * ever settling (D66). The glyphs ride endless CSS animations — the page's own
 * life — and the grid is rebuilt only when the column's size crosses a cell.
 *
 * The glyph alphabet, the digit share and the dim resting alpha follow the
 * optical matrix of `0DNANCY/agy-claude-style` (MIT, THIRD_PARTY_NOTICES.md);
 * the field is painted as DOM cells rather than a canvas because a canvas needs
 * a frame loop this skin refuses to own.
 */
const HORIZON_ATTR = 'data-dsh-deepcraft-horizon'
/** Present while the pointer stands inside the column, which is when its light shows. */
const POINTER_ATTR = 'data-dsh-deepcraft-horizon-pointer'
/** The host's center column, which the parts pass marks inside the root slot. */
const COLUMN_SELECTOR = '[data-dsh-deepcraft-part~="center-column"]'
/** The grid's pitch and the type size drawn in it, in CSS pixels. */
const CELL_W = 22
const CELL_H = 24
/** The most cells one rebuild makes, so a very large window stays cheap. */
const MAX_CELLS = 1500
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
const CLOUD_FLOOR = 0.08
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
  /** The column's box, kept between pointer moves so a move costs no layout read. */
  let box: DOMRect | null = null

  /** Build the glyph grid for the column's current box; the stylesheet times each cell off its own index. */
  function buildGrid() {
    if (grid === null || host === null) return
    box = host.getBoundingClientRect()
    const nextColumns = Math.max(1, Math.min(Math.ceil(box.width / CELL_W), 64))
    const nextRows = Math.max(1, Math.min(Math.ceil(box.height / CELL_H), Math.ceil(MAX_CELLS / nextColumns)))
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
    if (host !== null) {
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', clearPointer)
      clearPointer()
      host.removeAttribute(HORIZON_ATTR)
      host.style.removeProperty('--dsh-deepcraft-horizon-x')
      host.style.removeProperty('--dsh-deepcraft-horizon-y')
    }
    host = null
    box = null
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
    const glow = document.createElement('span')
    glow.className = 'dsh-deepcraft-horizon-glow'
    grid = document.createElement('span')
    grid.className = 'dsh-deepcraft-horizon-grid'
    const light = document.createElement('span')
    light.className = 'dsh-deepcraft-horizon-light'
    node.append(glow, grid, light)
    layer = node
    next.prepend(node)
    next.addEventListener('pointermove', onPointerMove, { passive: true })
    next.addEventListener('pointerleave', clearPointer)
    // The grid rebuild re-reads the box, so the pointer's cached one follows the
    // column's own resizes without a read per move.
    stopSize = observeSize(next, () => { buildGrid() })
    buildGrid()
  }

  /** The column changed, or a host re-render dropped the layer: put it back without touching layout. */
  function sync() {
    if (!alive) return
    const next = findColumn()
    if (next !== host) {
      if (next === null) detach()
      else attach(next)
    }
    if (host === null || layer === null) return
    if (layer.parentNode !== host) host.prepend(layer)
  }

  function clearPointer() {
    host?.removeAttribute(POINTER_ATTR)
  }

  /** The pointer's own light: two percentages the stylesheet reads for a local lift. */
  function onPointerMove(event: PointerEvent) {
    if (host === null || box === null || box.width === 0 || box.height === 0) return
    const inside = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom
    if (!inside) {
      clearPointer()
      return
    }
    if (host.getAttribute(POINTER_ATTR) === null) host.setAttribute(POINTER_ATTR, '')
    host.style.setProperty('--dsh-deepcraft-horizon-x', `${(((event.clientX - box.left) / box.width) * 100).toFixed(1)}%`)
    host.style.setProperty('--dsh-deepcraft-horizon-y', `${(((event.clientY - box.top) / box.height) * 100).toFixed(1)}%`)
  }

  /** A scroll moves the column's box without resizing it. */
  function onScroll() {
    if (host === null) return
    box = host.getBoundingClientRect()
  }

  const offTheme = subscribeMutations(document.body, {
    attributes: true,
    attributeFilter: [DARK_THEME_ATTRIBUTE, PALETTE_ATTR],
  }, () => { sync() })

  ui.heroHorizon = {
    measure() { sync() },
    sync,
    reposition() { sync() },
  }
  window.addEventListener('blur', clearPointer)
  document.addEventListener('scroll', onScroll, { passive: true, capture: true })
  window.addEventListener('resize', onScroll, { passive: true })
  sync()

  return () => {
    alive = false
    offTheme()
    window.removeEventListener('blur', clearPointer)
    document.removeEventListener('scroll', onScroll, { capture: true })
    window.removeEventListener('resize', onScroll)
    detach()
    delete ui.heroHorizon
  }
}

/** The center column, kept while it stays the first match (the parts pass marks it inside the root slot). */
const findColumn = cacheFirstMatch<HTMLElement>(COLUMN_SELECTOR)
