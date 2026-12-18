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
    rank: 48,
    pref: 'sunlight',
    title: 'sunlightTitle',
    desc: 'sunlightDesc',
  }, {
    tab: 'appearance',
    rank: 49,
    pref: 'sunlightTime',
    parent: 'sunlight',
    title: 'sunlightTimeTitle',
    desc: 'sunlightTimeDesc',
    choiceLabels: {
      noon: 'sunlightTimeNoon',
      morning: 'sunlightTimeMorning',
      dusk: 'sunlightTimeDusk',
      random: 'sunlightTimeRandom',
    },
  }, {
    tab: 'appearance',
    rank: 50,
    pref: 'sunlightStrength',
    parent: 'sunlight',
    control: 'sunlightStrength',
    title: 'sunlightStrengthTitle',
    desc: 'sunlightStrengthDesc',
  }],
  cases: [],
} satisfies FeatureManifest
