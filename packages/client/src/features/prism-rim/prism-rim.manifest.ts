import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'prismRim',
  order: 120,
  contracts: ['composer.card'],
  pref: 'prismRim',
  stylesheets: [{ file: 'prism-rim.css', rank: 371 }],
  settingsRows: [{
    tab: 'appearance',
    rank: 71,
    pref: 'prismRim',
    title: 'prismRimTitle',
    desc: 'prismRimDesc',
  }],
  cases: [],
} satisfies FeatureManifest
