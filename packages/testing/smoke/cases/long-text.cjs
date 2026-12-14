'use strict'
const { check, basicChecks, commonChecks } = require('./_shared.cjs')

module.exports = {
  // The long-text interactions on the stand-in's conversation column
  // (packages/client/src/features/long-text/, D89): mount, fold state,
  // expansion memory per flow key, the peer plugin's arbitration, the
  // preference switch and a clean teardown. The stand-in's own surfaces only;
  // the folding verdict against real host layout is the end-to-end lane's.
  'long-text'(r) {
    basicChecks(r)
    const report = r.longText || {}
    const initial = report.initial || {}
    check('a long user bubble folds behind exactly one toggle',
      initial.longFolded === true && initial.longToggleCount === true,
      JSON.stringify({ folded: initial.longFolded, oneToggle: initial.longToggleCount }))
    check('a short user message keeps the host shape: no fold, no toggle',
      initial.shortFolded === false && initial.shortToggle === false,
      JSON.stringify({ folded: initial.shortFolded, toggle: initial.shortToggle }))
    check('an assistant message of the same length is never the feature\'s business',
      initial.assistantFolded === false && initial.assistantToggle === false,
      JSON.stringify({ folded: initial.assistantFolded, toggle: initial.assistantToggle }))
    check('the same text under a second flow key folds independently',
      initial.secondToggle === true, JSON.stringify(initial.secondToggle))
    check('a bubble measured as hidden folds nothing yet',
      initial.hiddenFolded === false && initial.hiddenToggle === false,
      JSON.stringify({ folded: initial.hiddenFolded, toggle: initial.hiddenToggle }))

    const expanded = report.expanded || {}
    check('clicking the toggle expands the bubble: the cap attribute leaves, aria-expanded flips, the label reads Collapse',
      expanded.attributeGone === true && expanded.ariaExpanded === 'true' && expanded.text === 'Collapse',
      JSON.stringify(expanded))
    check('the same-text message under another flow key stays folded while one is expanded',
      expanded.otherStillFolded === true, JSON.stringify(expanded.otherStillFolded))

    const collapsed = report.collapsed || {}
    check('clicking again collapses the bubble back',
      collapsed.folded === true && collapsed.ariaExpanded === 'false',
      JSON.stringify(collapsed))

    const hiddenShown = report.hiddenShown || {}
    check('a hidden bubble folds once it becomes visible, with its toggle',
      hiddenShown.folded === true && hiddenShown.toggle === true,
      JSON.stringify(hiddenShown))

    const peerActive = report.peerActive || {}
    check('dsh-npie-fold running stands every control down while the theme sheet stays',
      peerActive.toggleCount === 0 && peerActive.foldedCount === 0 && peerActive.sheet === true,
      JSON.stringify(peerActive))
    const peerGone = report.peerGone || {}
    check('the mark leaving brings the folding back',
      peerGone.folded === true && peerGone.toggleCount > 0,
      JSON.stringify(peerGone))
    const peerReturned = report.peerReturned || {}
    check('the mark returning stands the folding down again',
      peerReturned.toggleCount === 0, JSON.stringify(peerReturned))

    const off = report.switchedOff || {}
    check('the preference switch off removes every control and cap',
      off.toggleCount === 0 && off.foldedCount === 0,
      JSON.stringify(off))
    const on = report.switchedOn || {}
    check('the preference switch back on rebuilds the folding',
      on.folded === true && on.toggleCount > 0,
      JSON.stringify(on))

    commonChecks(r)
  },
}
