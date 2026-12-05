/**
 * importance-sweep.cjs — the dead-selector sweep's shared machinery: the
 * transient marks its questions excuse, the selector parts it asks about,
 * and the inventory the deferred features' sheets add (D9, D72).
 *
 * The deferred sheets their feature links at install time paint only that
 * feature's elements, and a selector there that no state matches rots the
 * same way one in the immediate sheet does, so the sweep's inventory covers
 * them. Their text is the routed asset's bytes — brotli-compressed beside
 * the name the host serves, so reading the built asset is reading what the
 * page runs. The build refuses a deferred sheet any `!important`
 * (scripts/css.mjs), so the importance trials stay with the immediate sheet
 * alone and this inventory is the sweep's only use of the deferred text.
 * Keyframes rules count no selector, and the font sheet holds no rules at
 * all.
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const postcss = require('postcss')
const selectorParser = require('postcss-selector-parser')

const ROOT = path.resolve(__dirname, '..', '..')

/**
 * Selectors whose rule only applies while a transient mark is on the page:
 * no audited state carries them reliably, so a run that happened to catch
 * the element called the weight removable and the next run, which did not,
 * called it unmatched. Each entry is a contract, not a convenience: the
 * skin's own marks that go on and come off within one animation (a page's
 * arrival and leave), and the host's own mark for a theme transition. The
 * hover walk still covers the rules whose own trigger it can point at.
 */
const TRANSIENT_SELECTORS = [
  '[data-dsh-deepcraft-page-enter]', '[data-dsh-deepcraft-page-leave]',
  '[data-dsh-theme-transitioning]',
  // The delete card's confirm while its request is out: one round trip long.
  '.dsh-deepcraft-session-delete-button[data-busy]',
  // Island mascot states outside the idle/drag snapshots: one-shot reactions,
  // idle extras, 60s sleep, and turn/multi-session/approval/error states.
  ...[
    'waking', 'typing', 'music', 'conducting', 'building', 'compacting',
    'thinking', 'notification', 'happy', 'jumping', 'tickle', 'waving',
    'error', 'sleeping', 'poke-left', 'poke-right',
  ].map((state) => `.dsh-deepcraft-island[data-animation=${state}]`),
]

/**
 * Pseudo-classes that need an interaction or a form state: the sweep asks
 * whether a selector's element exists at all, so these come out before the
 * query. A `:not(...)` keeps its own — an element that is not hovered is the
 * ordinary case there.
 */
const STATE_PSEUDOS = new Set([
  ':hover', ':active', ':focus', ':focus-visible', ':focus-within', ':target',
  ':checked', ':disabled', ':enabled', ':required', ':optional', ':valid', ':invalid',
  ':user-invalid', ':in-range', ':out-of-range', ':placeholder-shown', ':autofill',
  ':indeterminate', ':default', ':read-only', ':read-write', ':open', ':popover-open',
  ':link', ':visited', ':any-link',
])

/** Whether a pseudo-class sits inside a `:not(...)`, where removing it would change the question. */
function insideNot(node) {
  for (let parent = node.parent; parent !== undefined; parent = parent.parent) {
    if (parent.type === 'pseudo' && parent.value.toLowerCase() === ':not') return true
  }
  return false
}

/**
 * A rule's selector list as the sweep reads it: pseudo-elements and the
 * pseudo-classes of a state taken out, one entry per selector of the list.
 */
function sweepParts(selector) {
  const parts = []
  selectorParser((selectors) => {
    selectors.each((selector) => {
      const base = selector.clone()
      base.walkPseudos((node) => {
        const value = node.value.toLowerCase()
        if (value.startsWith('::') || value === ':before' || value === ':after') node.remove()
        else if (STATE_PSEUDOS.has(value) && !insideNot(node)) node.remove()
      })
      parts.push(base.toString().trim())
    })
  }).processSync(selector)
  return parts
}

/**
 * The sweep inventory parts of every deferred sheet, each with the excuse
 * `planImportance`'s own sweep table would give it.
 *
 * @returns a Map of selector part → why no state can be asked about it (or null).
 */
function deferredSelectors() {
  const parts = new Map()
  const assetsDir = path.join(ROOT, 'lib', 'assets')
  if (!fs.existsSync(assetsDir)) return parts
  for (const file of fs.readdirSync(assetsDir)) {
    if (!file.endsWith('.css.br')) continue
    const text = zlib.brotliDecompressSync(fs.readFileSync(path.join(assetsDir, file))).toString('utf8')
    postcss.parse(text).walkRules((rule) => {
      if (rule.parent.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return
      const keep = TRANSIENT_SELECTORS.some((needle) => rule.selector.includes(needle)) ? 'transient state' : rule.parent.type === 'rule' ? 'nested' : null
      for (const part of sweepParts(rule.selector)) if (!parts.has(part)) parts.set(part, keep)
    })
  }
  return parts
}

module.exports = { TRANSIENT_SELECTORS, sweepParts, deferredSelectors }
