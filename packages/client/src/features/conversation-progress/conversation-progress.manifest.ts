import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'conversationProgress',
  order: 135,
  contracts: [
    'chat.scroller',
    'chat.flow',
    'chat.flow-kind',
    'chat.flow-key',
    'chat.running',
    'chat.holding',
    'chat.turn',
    'chat.group-part',
    'chat.step-process',
    'chat.step-process-body',
    'chat.streaming',
    'chat.shimmer',
    'chat.turn-process',
    'chat.process-activity',
    'conversation.session-attribute',
  ],
  pref: 'conversationProgress',
  stylesheets: [{ file: 'conversation-progress.css', rank: 377 }],
  settingsRows: [{
    tab: 'conversation',
    rank: 10,
    pref: 'conversationProgress',
    control: 'conversationProgress',
    title: 'progressTitle',
    desc: 'progressDesc',
  }],
  cases: ['settings', 'skin-center-arrival'],
} satisfies FeatureManifest
