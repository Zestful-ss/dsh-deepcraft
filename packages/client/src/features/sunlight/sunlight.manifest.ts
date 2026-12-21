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
    tab: 'background',
    group: 'light',
    rank: 10,
    pref: 'sunlight',
    title: 'sunlightTitle',
    desc: 'sunlightDesc',
  }, {
    tab: 'background',
    group: 'light',
    rank: 20,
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
    visibleWhen: [{ pref: 'sunlight', values: [true] }],
  }, {
    tab: 'background',
    group: 'light',
    rank: 30,
    pref: 'sunlightStrength',
    parent: 'sunlight',
    control: 'sunlightStrength',
    title: 'sunlightStrengthTitle',
    desc: 'sunlightStrengthDesc',
    visibleWhen: [{ pref: 'sunlight', values: [true] }],
  }],
  cases: [],
} satisfies FeatureManifest
