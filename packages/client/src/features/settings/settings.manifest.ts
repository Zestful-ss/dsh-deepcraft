import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'settings',
  handle: 'settingsNav',
  order: 260,
  load: 'deferred',
  contracts: ['shell.account-trigger', 'shell.dark-theme', 'shell.foot-area', 'shell.menu', 'shell.settings-button'],
  ungated: '设置页本身',
  stylesheets: [
    { file: 'settings.css', rank: 310 },
    { file: 'settings-tabs.css', rank: 311 },
  ],
  cases: ['settings', 'late-forms', 'host-palette', 'fonts', 'skin-center-handoff', 'skin-center-arrival']
} satisfies FeatureManifest
