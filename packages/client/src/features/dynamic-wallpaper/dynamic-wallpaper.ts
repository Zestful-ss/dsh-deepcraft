import { readPrefs, subscribePrefs } from '../../core/prefs'
import { WALLPAPER_DYNAMIC } from '../../constants'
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
 * Reduced motion, low power and a hidden page stop the animations through the
 * stylesheet's own gates.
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

  /** Follow the switch: the layer stands only while the dynamic source is on. */
  function sync() {
    if (!alive) return
    const prefs = readPrefs()
    const wanted = prefs.wallpaperSource === WALLPAPER_DYNAMIC
    if (!wanted) {
      remove()
      return
    }
    if (layer === null) {
      layer = build()
      document.body.appendChild(layer)
      document.body.setAttribute(LAYER_ATTR, '')
    }
    // Appending again keeps the layer after a sibling that mounted later; both
    // sit at z-index -1 among the body's children. The guard keeps a pass that
    // changes nothing from moving the node through the tree — every re-append
    // is a pair of mutations the shared observer would otherwise count (D40).
    else if (layer.parentNode !== document.body || layer.nextSibling !== null) document.body.appendChild(layer)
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
  ui.dynamicWallpaper = { sync }
  sync()

  return () => {
    alive = false
    offPrefs()
    remove()
    delete ui.dynamicWallpaper
  }
}
