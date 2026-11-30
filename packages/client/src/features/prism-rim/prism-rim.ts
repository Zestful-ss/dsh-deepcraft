import { subscribePrefs } from '../../core/prefs'
import { observeSize, subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { findComposerCard } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './prism-rim.manifest'

/**
 * The composer's prism rim: a ring laid over the card's own edge, painted as a
 * conic gradient the stylesheet turns on its own clock (prism-rim.css). The
 * ring's brightest arc leans toward the pointer through two custom properties
 * this module writes on the card, and the colours come from the palette's own
 * tokens, so a palette change needs no work here.
 *
 * The ring never runs a frame loop of its own: an endless CSS animation is the
 * page's own life, while a `requestAnimationFrame` loop would keep the skin
 * asking for passes and stop the page from ever settling (D66).
 */
const ANCHOR_ATTR = 'data-dsh-deepcraft-prism-rim-anchor'
/** The ring's angle toward the pointer, in degrees, and how strongly the pointer leans it. */
const ANGLE_PROPERTY = '--dsh-deepcraft-prism-rim-angle'
const LEAN_PROPERTY = '--dsh-deepcraft-prism-rim-lean'
/** How far outside the card a pointer still steers the ring, in CSS pixels. */
const POINTER_REACH = 140

export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let card: HTMLElement | null = null
  let ring: HTMLElement | null = null
  let stopSize: (() => void) | null = null
  let alive = true
  let lastAngle = -1
  let lastLean = -1

  /** Write the ring's lean, skipping the write when neither number moved. */
  function lean(angle: number, amount: number) {
    if (card === null) return
    if (Math.abs(angle - lastAngle) < 1 && Math.abs(amount - lastLean) < 0.01) return
    lastAngle = angle
    lastLean = amount
    card.style.setProperty(ANGLE_PROPERTY, `${angle.toFixed(1)}deg`)
    card.style.setProperty(LEAN_PROPERTY, amount.toFixed(2))
  }

  function rest() {
    if (card === null) return
    lastAngle = -1
    lastLean = -1
    card.style.removeProperty(ANGLE_PROPERTY)
    card.style.removeProperty(LEAN_PROPERTY)
  }

  function detach() {
    if (stopSize !== null) stopSize()
    stopSize = null
    ring?.remove()
    ring = null
    if (card !== null) {
      card.removeAttribute(ANCHOR_ATTR)
      card.style.removeProperty(ANGLE_PROPERTY)
      card.style.removeProperty(LEAN_PROPERTY)
    }
    card = null
    lastAngle = -1
    lastLean = -1
  }

  function attach(next: HTMLElement) {
    detach()
    card = next
    next.setAttribute(ANCHOR_ATTR, '')
    const node = document.createElement('span')
    node.className = 'dsh-deepcraft-prism-rim'
    node.setAttribute('aria-hidden', 'true')
    node.setAttribute('data-dsh-deepcraft-quiet', '')
    ring = node
    next.appendChild(node)
    // The ring's corner radius follows the card's own, so a material layer that
    // changes the shape carries the ring with it.
    stopSize = observeSize(next, () => {
      if (card === null || ring === null) return
      const corner = getComputedStyle(card).borderTopLeftRadius
      ring.style.setProperty('--dsh-deepcraft-prism-rim-radius', corner === '' ? '18px' : corner)
    })
    const corner = getComputedStyle(next).borderTopLeftRadius
    node.style.setProperty('--dsh-deepcraft-prism-rim-radius', corner === '' ? '18px' : corner)
  }

  /** The card changed, or a host re-render dropped the ring: put it back without touching layout. */
  function sync() {
    if (!alive) return
    const next = findComposerCard()
    if (next !== card) {
      if (next === null) detach()
      else attach(next)
    }
    if (card === null || ring === null) return
    if (ring.parentNode !== card) card.appendChild(ring)
  }

  function onPointerMove(event: PointerEvent) {
    if (card === null) return
    const rect = card.getBoundingClientRect()
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    const away = Math.hypot(Math.max(Math.abs(dx) - rect.width / 2, 0), Math.max(Math.abs(dy) - rect.height / 2, 0))
    if (away > POINTER_REACH) {
      rest()
      return
    }
    lean((Math.atan2(dy, dx) * 180) / Math.PI, 1 - (away / POINTER_REACH) * 0.62)
  }

  const offPrefs = subscribePrefs(() => { sync() })
  const offTheme = subscribeMutations(document.body, {
    attributes: true,
    attributeFilter: ['data-ds-dark-theme', 'data-dsh-deepcraft-palette', 'data-dsh-deepcraft-accent'],
  }, () => { sync() })
  document.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('pointerleave', rest)

  ui.prismRim = {
    sync,
    reposition() { sync() },
    onPointerDown(target) {
      if (card !== null && target instanceof Node && !card.contains(target)) rest()
    },
  }
  sync()

  return () => {
    alive = false
    offPrefs()
    offTheme()
    document.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerleave', rest)
    detach()
    delete ui.prismRim
  }
}
