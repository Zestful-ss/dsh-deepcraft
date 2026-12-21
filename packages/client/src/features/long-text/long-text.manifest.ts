import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'longTextFolding',
  order: 130,
  contracts: [
    'chat.flow-kind',
    'chat.flow-key',
    'chat.user-message-bubble',
    'chat.scroller',
    'conversation.session-attribute',
    'composer.card',
    'composer.input',
    'peer.npie-fold-style',
  ],
  pref: 'longTextFolding',
  stylesheets: [{ file: 'long-text.css', rank: 376 }],
  settingsRows: [{
    tab: 'conversation',
    rank: 20,
    pref: 'longTextFolding',
    title: 'longTextTitle',
    desc: 'longTextDesc',
  }],
  cases: ['long-text'],
} satisfies FeatureManifest
