import { readPrefs, subscribePrefs } from '../../core/prefs'
import { PALETTE_ATTR, PALETTE_HOST, WALLPAPER_DYNAMIC } from '../../constants'
import { placeLastOnBody } from '../../shared/body-mount'
import { subscribeMutations } from '@dsh-deepcraft/engine/bus'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './dynamic-wallpaper.manifest'

/**
 * The canvas wallpapers the `dynamic` source offers (dynamic-wallpaper.css):
 * three palettes of endless CSS animation — drifting aurora bands, flowing
 * nebula clouds, and a lattice of falling light. The layer paints itself, so
 * this module only keeps one element on the page carrying the chosen theme,
 * and the stylesheet reads the palette's tokens for its colours.
 *
 * No frame loop runs here: the settle rule counts every `requestAnimationFrame`
 * the page asks for, and a loop would keep the page from ever settling (D66).
 * Reduced motion and low power stop the animations through the stylesheet's
 * own gates; a hidden page needs nothing from either, since the browser stops
 * painting it.
 */
const LAYER_ATTR = 'data-dsh-deepcraft-dynamic-wallpaper'
/** The theme the layer carries, which is what the stylesheet's three palettes key on. */
const THEME_ATTR = 'data-dsh-deepcraft-dynamic-theme'

export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let layer: HTMLElement | null = null
  let theme: string | null = null
  let alive = true

  /** Build the layer's own bands once; each theme is a set of gradients the stylesheet recolours and moves. */
  function build() {
    const node = document.createElement('div')
    node.setAttribute(LAYER_ATTR, '')
    node.setAttribute('aria-hidden', 'true')
    node.setAttribute('data-dsh-deepcraft-quiet', '')
    for (const name of ['a', 'b', 'c', 'd']) {
      const band = document.createElement('span')
      band.className = `dsh-deepcraft-dynamic-band dsh-deepcraft-dynamic-band-${name}`
      node.appendChild(band)
    }
    return node
  }

  /**
   * Follow the switch: the layer stands only while the dynamic source is on
   * and the palette shows it — under "follow the host" the shell keeps the
   * host's own paint and the layer has nowhere to show through (D80), the
   * same answer the reader's own wallpaper gives in features/wallpaper. The
   * palette answer is the document's, not the preference's: the palette
   * cards' hover preview writes the attribute ahead of any stored value
   * (settings-tab-appearance.ts), and the stylesheets gate on it alone.
   */
  function sync() {
    if (!alive) return
    const prefs = readPrefs()
    const palette = document.body.getAttribute(PALETTE_ATTR) ?? prefs.palette
    const wanted = prefs.wallpaperSource === WALLPAPER_DYNAMIC && palette !== PALETTE_HOST
    if (!wanted) {
      remove()
      return
    }
    if (layer === null) {
      layer = build()
      document.body.appendChild(layer)
      document.body.setAttribute(LAYER_ATTR, '')
    }
    else placeLastOnBody(layer)
    if (prefs.wallpaperDynamicId !== theme) {
      theme = prefs.wallpaperDynamicId
      layer.setAttribute(THEME_ATTR, theme)
    }
  }

  function remove() {
    layer?.remove()
    layer = null
    theme = null
    document.body.removeAttribute(LAYER_ATTR)
  }

  const offPrefs = subscribePrefs(sync)
  const offPalette = subscribeMutations(document.body, {
    attributes: true,
    attributeFilter: [PALETTE_ATTR],
  }, () => sync())
  ui.dynamicWallpaper = { sync }
  sync()

  return () => {
    alive = false
    offPrefs()
    offPalette()
    remove()
    delete ui.dynamicWallpaper
  }
}
