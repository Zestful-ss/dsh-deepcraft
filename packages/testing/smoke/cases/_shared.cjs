'use strict'
const { MARKUP, same, check } = require('../shared.cjs')

/** WCAG contrast ratio between two colour readings: `rgb(r, g, b)` or `#rrggbb`. */
function contrast(a, b) {
  const luminance = (css) => {
    const hex = /^#([0-9a-f]{6})$/i.exec(String(css).trim())
    const raw = hex === null ? String(css).match(/[\d.]+/g).slice(0, 3) : [0, 2, 4].map((at) => String(parseInt(hex[1].slice(at, at + 2), 16)))
    const channels = raw.map((value) => {
      const c = Number(value) / 255
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  }
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/**
 * The two checks every case opens with: the install completed and no feature
 * reported a failure. The cases whose subject is a failing host API
 * (install-fault, sync-fault) state their own expectations instead, and the
 * three that never look at the console keep the install check alone.
 */
function basicChecks(r) {
  check('apply() completes', r.applyError === null, r.applyError)
  check('no feature reported a failure', r.errors.length === 0, r.errors.join(' | '))
}

/** Checks every case shares: a clean teardown and an idle scheduler. */
function commonChecks(r) {
  check('nothing the skin runs leaves an uncaught error or an unhandled rejection',
    Array.isArray(r.uncaught) && r.uncaught.length === 0, (r.uncaught || []).join(' | ').slice(0, 600))
  check("the host's solid hover chip keeps its label readable on its fill",
    r.chipInk !== null && r.chipFill !== null && contrast(r.chipInk, r.chipFill) >= 4.5,
    JSON.stringify({ ink: r.chipInk, fill: r.chipFill }))
  check('a filled host anchor keeps its own ink instead of the link colour',
    r.topUpInk !== null && r.topUpFill !== null && r.topUpInk !== r.topUpFill &&
      contrast(r.topUpInk, r.topUpFill) >= 3,
    JSON.stringify({ ink: r.topUpInk, fill: r.topUpFill }))
  check('scheduler idle once settled (0 passes in 1 s)', r.idlePasses === 0,
    `${r.idlePasses} passes${(r.idlePassTimes ?? []).length === 0 ? '' : ` at ${r.idlePassTimes.join('ms, ')}ms`}`, 'timing')
  check('a closed popover card claims no menu role for the host\'s keyboard arbitration',
    r.closedMenuCards === 0, `${r.closedMenuCards} closed cards carry role=menu`)
  check('teardown registered with the host', r.teardownRegistered)
  check("the sheet carries this package's own module-system tags, so no sibling's bookkeeping can take it away",
    r.sheetPlugin === 'dsh-deepcraft' && r.sheetPluginCss === 'dsh-deepcraft/client.css' && r.sheetClaimable === false,
    JSON.stringify({ plugin: r.sheetPlugin, css: r.sheetPluginCss, claimable: r.sheetClaimable }))
  check("a sibling's untagged sheet stays out of this package's bookkeeping, so no reload of this package removes it",
    r.siblingSheetTag === 'dsh-deepcraft/foreign-sheet' && r.siblingSheetClaimable === false && r.siblingSheetSurvives === true,
    JSON.stringify({ tag: r.siblingSheetTag, claimable: r.siblingSheetClaimable, survives: r.siblingSheetSurvives }))
  check("a sibling's sheet arriving after this bundle is parked before any package can claim it",
    r.lateSheetTag === 'dsh-deepcraft/foreign-sheet' && r.lateSheetClaimable === false,
    JSON.stringify({ tag: r.lateSheetTag, claimable: r.lateSheetClaimable }))
  if (!r.teardownRegistered) return
  check('teardown leaves no skin node, marker, body attribute or stylesheet',
    r.leftNodes === 0 && r.leftMarkers === 0 && r.leftAttrs.length === 0 && !r.leftStylesheet,
    `nodes ${r.leftNodes}, markers ${r.leftMarkers}, attrs ${JSON.stringify(r.leftAttrs)}, stylesheet ${r.leftStylesheet}`)
  check('no pass runs after teardown', r.passesAfterTeardown === 0, `${r.passesAfterTeardown} passes`)
}

/**
 * Two colour spellings read as the same paint: `rgba(r, g, b, a)` and the
 * `color(srgb …)` serialization Chromium gives a `color-mix()` result share
 * one channel tuple. Reads are compared numerically because the serialization
 * a computed value lands in is the engine's, not the sheet's.
 */
function sameColour(a, b) {
  const channels = (css) => {
    const srgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/.exec(String(css).trim())
    if (srgb !== null) return srgb.slice(1).filter((x) => x !== undefined).map((x, at) => Math.round(Number(x) * (at === 3 ? 100 : 255) * 100) / 100)
    const raw = String(css).match(/[\d.]+/g)
    if (raw === null || raw.length < 3) return null
    return raw.map((x, at) => Math.round(Number(x) * (at === 3 ? 100 : 1) * 100) / 100)
  }
  const one = channels(a)
  const two = channels(b)
  if (one === null || two === null || one.length !== two.length) return false
  return one.every((value, at) => Math.abs(value - two[at]) < (at === 3 ? 1 : 0.6))
}

module.exports = { MARKUP, same, check, contrast, sameColour, basicChecks, commonChecks }
