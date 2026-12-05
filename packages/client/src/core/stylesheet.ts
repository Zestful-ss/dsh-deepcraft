import { UNTAGGED_SHEET_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { mountStylesheet as mountSheet, parkForeignSheets as parkSheets } from '@dsh-deepcraft/engine/stylesheet'
import { FONT_FACES_URL, STYLESHEET } from 'virtual:dsh-deepcraft/generated'
import { FOREIGN_SHEET_TAG, PACKAGE_NAME, STYLE_ID, STYLE_PLUGIN_CSS } from '../constants'

/**
 * This package's sheets, named for the engine that mounts them (D9, D73): the
 * mechanism lives in packages/engine/src/stylesheet.ts, and the ids, the plugin
 * name and the built sheet are this package's own.
 */

/**
 * Park a sibling's untagged stylesheet so no package's bookkeeping can take it.
 *
 * Two moments call this, because a sweep never waits for the skin: the module
 * scope of packages/client/src/entry.ts, the only code of ours that runs before
 * the sweep of our own materialization, and the head watch, which sees a sheet
 * arriving after it.
 */
export function parkForeignSheets() {
  parkSheets(UNTAGGED_SHEET_SELECTOR, STYLE_ID, FOREIGN_SHEET_TAG)
}

/**
 * Mount the skin's stylesheet, once per generation (D81).
 *
 * @returns this generation's stop function.
 */
export function mountStylesheet() {
  return mountSheet({ id: STYLE_ID, text: STYLESHEET, packageName: PACKAGE_NAME, pluginCss: STYLE_PLUGIN_CSS })
}

/** The font sheet's element id; the generation bookkeeping matches the theme sheet's. */
const FACES_ID = `${STYLE_ID}-faces`
/** The generation whose font sheet link is mounted. */
let facesGeneration = 0
let facesLastGeneration = 0

/**
 * Link the @font-face sheet, once per generation. Its registrations are pure
 * data — hundreds of slice rules the bundle no longer carries — served as a
 * hashed asset and read straight into the CSSOM. A `<link>` rather than a
 * `<style>`: the text never re-enters the page's JavaScript, and the browser's
 * font matching is lazy enough that the faces arriving a request behind the
 * theme sheet only repeat what `font-display: swap` already allows.
 *
 * @returns this generation's stop function: it unlinks the sheet unless a
 *   newer generation linked after it (mountStylesheet's own rule).
 */
export function mountFontFaces() {
  const generation = ++facesLastGeneration
  facesGeneration = generation
  let link = document.getElementById(FACES_ID) as HTMLLinkElement | null
  if (link === null) {
    link = document.createElement('link')
    link.id = FACES_ID
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  }
  link.dataset.plugin = PACKAGE_NAME
  if (link.href !== new URL(FONT_FACES_URL, location.href).href) link.href = FONT_FACES_URL
  return () => {
    if (facesGeneration === generation) link.remove()
  }
}
