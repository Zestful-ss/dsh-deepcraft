import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'smoothCaret',
  order: 125,
  contracts: ['composer.card', 'composer.input'],
  pref: 'smoothCaret',
  stylesheets: [{ file: 'smooth-caret.css', rank: 372 }],
  settingsRows: [{
    tab: 'appearance',
    rank: 72,
    pref: 'smoothCaret',
    title: 'smoothCaretTitle',
    desc: 'smoothCaretDesc',
  }],
  cases: [],
} satisfies FeatureManifest
