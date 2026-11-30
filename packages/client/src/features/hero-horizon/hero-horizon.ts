import { observeSize, subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { findHeroRoot } from '@dsh-deepcraft/engine/host'
import { DARK_THEME_ATTRIBUTE } from '@dsh-deepcraft/contracts/dom'
import { PALETTE_ATTR, QUIET_ATTR } from '../../constants'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './hero-horizon.manifest'

/**
 * The home page's horizon (hero-horizon.css): a glow along the hero root's
 * bottom edge and a grid of glyphs above it, both painted by endless CSS
 * animations. Nothing here runs a frame loop — the settle rule counts every
 * `requestAnimationFrame` the page asks for, and a loop would keep the page
 * from ever settling (D66); an endless CSS animation is the page's own life.
 *
 * The grid is rebuilt only when the root's size crosses a cell, and the
 * pointer's own light is one custom property the stylesheet reads.
 */
const HORIZON_ATTR = 'data-dsh-deepcraft-horizon'
/** The grid's pitch and the type size drawn in it, in CSS pixels. */
const CELL_W = 22
const CELL_H = 20
/** The most cells one rebuild makes, so a very large window stays cheap. */
const MAX_CELLS = 2400
const GLYPHS = '.:-=+*#%@'

export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let host: HTMLElement | null = null
  let layer: HTMLElement | null = null
  let grid: HTMLElement | null = null
  let stopSize: (() => void) | null = null
  let alive = true
  let columns = 0
  let rows = 0

  /** Build the glyph grid for the root's current box; the stylesheet times each cell off its own index. */
  function buildGrid() {
    if (grid === null || host === null) return
    const box = host.getBoundingClientRect()
    const nextColumns = Math.max(1, Math.min(Math.ceil(box.width / CELL_W), 64))
    const nextRows = Math.max(1, Math.min(Math.ceil((box.height * 0.62) / CELL_H), Math.ceil(MAX_CELLS / nextColumns)))
    if (nextColumns === columns && nextRows === rows) return
    columns = nextColumns
    rows = nextRows
    const fragment = document.createDocumentFragment()
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < nextColumns; column += 1) {
        const cell = document.createElement('span')
        cell.className = 'dsh-deepcraft-horizon-glyph'
        cell.textContent = GLYPHS[(row * 3 + column * 5) % GLYPHS.length]
        // Two indices the stylesheet turns into a delay and a phase: a diagonal
        // wave, so neighbouring cells never rise together.
        cell.style.setProperty('--dsh-deepcraft-horizon-column', String(column))
        cell.style.setProperty('--dsh-deepcraft-horizon-row', String(row))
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
      host.removeAttribute(HORIZON_ATTR)
      host.style.removeProperty('--dsh-deepcraft-horizon-x')
      host.style.removeProperty('--dsh-deepcraft-horizon-y')
    }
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
    const glow = document.createElement('span')
    glow.className = 'dsh-deepcraft-horizon-glow'
    grid = document.createElement('span')
    grid.className = 'dsh-deepcraft-horizon-grid'
    node.append(glow, grid)
    layer = node
    next.prepend(node)
    stopSize = observeSize(next, () => { buildGrid() })
    buildGrid()
  }

  /** The root changed, or a host re-render dropped the layer: put it back without touching layout. */
  function sync() {
    if (!alive) return
    const next = findHeroRoot()
    if (next !== host) {
      if (next === null) detach()
      else attach(next)
    }
    if (host === null || layer === null) return
    if (layer.parentNode !== host) host.prepend(layer)
  }

  /** The pointer's own light: two percentages the stylesheet reads for a local lift. */
  function onPointerMove(event: PointerEvent) {
    if (host === null) return
    const box = host.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return
    host.style.setProperty('--dsh-deepcraft-horizon-x', `${(((event.clientX - box.left) / box.width) * 100).toFixed(1)}%`)
    host.style.setProperty('--dsh-deepcraft-horizon-y', `${(((event.clientY - box.top) / box.height) * 100).toFixed(1)}%`)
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
  document.addEventListener('pointermove', onPointerMove, { passive: true })
  sync()

  return () => {
    alive = false
    offTheme()
    document.removeEventListener('pointermove', onPointerMove)
    detach()
    delete ui.heroHorizon
  }
}
