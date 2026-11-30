import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'heroHorizon',
  order: 25,
  contracts: ['shell.phase', 'composer.card', 'shell.dark-theme'],
  pref: 'heroHorizon',
  stylesheets: [{ file: 'hero-horizon.css', rank: 373 }],
  settingsRows: [{
    tab: 'appearance',
    rank: 73,
    pref: 'heroHorizon',
    title: 'heroHorizonTitle',
    desc: 'heroHorizonDesc',
  }],
  cases: [],
} satisfies FeatureManifest
