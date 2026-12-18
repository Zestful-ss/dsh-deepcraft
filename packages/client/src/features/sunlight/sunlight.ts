import { readPrefs, subscribePrefs } from '../../core/prefs'
import { PALETTE_ATTR, PALETTE_HOST, SUNLIGHT_TIME_DUSK, SUNLIGHT_TIME_MORNING, SUNLIGHT_TIME_NOON, SUNLIGHT_TIME_RANDOM } from '../../constants'
import { buildLayer } from '../../shared/body-mount'
import { subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { setAttributeIfChanged } from '@dsh-deepcraft/engine/dom'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './sunlight.manifest'

/**
 * The clear day's leaf shadows over the window (sunlight.css): three original
 * drawings of one canopy — a near branch reaching in from the top-right
 * corner, one sweeping along the top edge, a faint one from the left —
 * drifting out of step like the canopy in a light breeze. The layer sits
 * inside the shell root, above the canvas and wallpaper and below the root's
 * contents. It ignores the pointer and stays still under Reduced animation.
 *
 * No frame loop runs here: the settle rule counts every `requestAnimationFrame`
 * the page asks for, and a loop would keep the page from ever settling (D66).
 * The sway is transform alone on the compositor, so the layer costs a paint
 * only while it moves.
 */
const LAYER_ATTR = 'data-dsh-deepcraft-sunlight-layer'
const SHOWN_ATTR = 'data-dsh-deepcraft-sunlight-shown'
/** The light time the layer carries; the stylesheet keys its angle and offset on it. */
const TIME_ATTR = 'data-dsh-deepcraft-sunlight-time'
/** The layer's three drawings, from near to faint. */
const DAPPLES = ['a', 'b', 'c'] as const
/** The three fixed light times a random choice selects between. */
const LIGHT_TIMES = [SUNLIGHT_TIME_NOON, SUNLIGHT_TIME_MORNING, SUNLIGHT_TIME_DUSK] as const

export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let layer: HTMLElement | null = null
  let chosenFor: string | null = null
  let chosenTime: string = SUNLIGHT_TIME_NOON
  let alive = true

  /**
   * Follow the switch: the layer stands only while the sunlight choice is on
   * and the palette shows it — under "follow the host" the shell keeps the
   * host's own paint and nothing of the skin draws over it (D80), the same
   * answer the dynamic wallpaper gives. The palette answer is the document's,
   * not the preference's: the palette cards' hover preview writes the
   * attribute ahead of any stored value (settings-tab-appearance.ts).
   */
  function sync() {
    if (!alive) return
    const prefs = readPrefs()
    const palette = document.body.getAttribute(PALETTE_ATTR) ?? prefs.palette
    const wanted = prefs.sunlight && palette !== PALETTE_HOST
    const root = wanted ? document.getElementById('root') : null
    if (root === null) {
      remove()
      return
    }
    // Each dapple is one masked drawing the stylesheet tints and sways.
    layer ??= buildLayer(LAYER_ATTR, 'dsh-deepcraft-sunlight-dapple', DAPPLES)
    if (layer.parentElement !== root) {
      root.appendChild(layer)
      document.body.setAttribute(SHOWN_ATTR, '')
    }
    if (prefs.sunlightTime !== chosenFor) {
      chosenFor = prefs.sunlightTime
      chosenTime = prefs.sunlightTime === SUNLIGHT_TIME_RANDOM
        ? LIGHT_TIMES[Math.floor(Math.random() * LIGHT_TIMES.length)]
        : prefs.sunlightTime
    }
    setAttributeIfChanged(layer, TIME_ATTR, chosenTime)
  }

  function remove() {
    if (layer === null) return
    layer.remove()
    layer = null
    chosenFor = null
    document.body.removeAttribute(SHOWN_ATTR)
  }

  const offPrefs = subscribePrefs(sync)
  const offPalette = subscribeMutations(document.body, {
    attributes: true,
    attributeFilter: [PALETTE_ATTR],
  }, () => sync())
  ui.sunlight = { sync }
  sync()

  return () => {
    alive = false
    offPrefs()
    offPalette()
    remove()
    delete ui.sunlight
  }
}
