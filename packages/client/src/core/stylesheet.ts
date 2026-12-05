import { UNTAGGED_SHEET_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { mountStylesheet as mountSheet, parkForeignSheets as parkSheets } from '@dsh-deepcraft/engine/stylesheet'
import { FEATURE_SHEETS, FONT_FACES_URL, STYLESHEET } from 'virtual:dsh-deepcraft/generated'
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

/**
 * Link one hashed asset sheet behind one element id. A `<link>` rather than a
 * `<style>`: the text never re-enters the page's JavaScript, and the browser
 * reads it straight into the CSSOM. The link mounts after the theme sheet in
 * the head, so what the cascade decides at equal specificity keeps the built
 * order's answer: a rule the link carries is scoped to its own feature's
 * elements and meets no rule of another sheet on the same element (the
 * split's overlap analysis, scripts/build.mjs).
 *
 * @returns this link's stop function: it unlinks the sheet unless a newer
 *   mount of the same id linked after it (mountStylesheet's own rule).
 */
function linkSheet(id: string, url: string, book: { generation: number, last: number }) {
  const generation = ++book.last
  book.generation = generation
  let link = document.getElementById(id) as HTMLLinkElement | null
  if (link === null) {
    link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  }
  link.dataset.plugin = PACKAGE_NAME
  if (link.href !== new URL(url, location.href).href) link.href = url
  return () => {
    if (book.generation === generation) link.remove()
  }
}

/** The font sheet's element id; the generation bookkeeping matches the theme sheet's. */
const FACES_ID = `${STYLE_ID}-faces`
/** The generation bookkeeping the font sheet's link is mounted under. */
const facesBook = { generation: 0, last: 0 }

/**
 * Link the @font-face sheet, once per generation. Its registrations are pure
 * data — hundreds of slice rules the bundle no longer carries — served as a
 * hashed asset. The browser's font matching is lazy enough that the faces
 * arriving a request behind the theme sheet only repeat what
 * `font-display: swap` already allows.
 *
 * @returns this generation's stop function, following linkSheet's rule.
 */
export function mountFontFaces() {
  return linkSheet(FACES_ID, FONT_FACES_URL, facesBook)
}

/** The mount generation per feature id, as one feature id carries one link. */
const featureBooks = new Map<string, { generation: number, last: number }>()

/**
 * Link a deferred feature's own sheet when it installs (D72). The sheet
 * shipped as a routed asset beside the chunk, so the rules reach the CSSOM
 * with the elements they style, and the feature's teardown unlinks them with
 * the elements they leave. A feature whose sheet the build did not split out
 * — one the manifests never name — has nothing to link.
 *
 * @returns this mount's stop function, following linkSheet's rule.
 */
export function mountFeatureSheet(feature: string) {
  const url = FEATURE_SHEETS[feature]
  if (url === undefined) throw new Error(`dsh-deepcraft: the feature "${feature}" carries no routed sheet`)
  let book = featureBooks.get(feature)
  if (book === undefined) {
    book = { generation: 0, last: 0 }
    featureBooks.set(feature, book)
  }
  return linkSheet(`${STYLE_ID}-${feature}`, url, book)
}
