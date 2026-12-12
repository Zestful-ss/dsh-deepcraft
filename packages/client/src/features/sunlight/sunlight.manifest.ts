import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'sunlight',
  order: 146,
  contracts: [],
  pref: 'sunlight',
  stylesheets: [
    { file: 'sunlight.css', rank: 375 },
  ],
  settingsRows: [{
    tab: 'appearance',
    rank: 47,
    pref: 'sunlight',
    title: 'sunlightTitle',
    desc: 'sunlightDesc',
  }, {
    tab: 'appearance',
    rank: 48,
    pref: 'sunlightStrength',
    parent: 'sunlight',
    control: 'sunlightStrength',
    title: 'sunlightStrengthTitle',
    desc: 'sunlightStrengthDesc',
  }],
  cases: [],
} satisfies FeatureManifest
