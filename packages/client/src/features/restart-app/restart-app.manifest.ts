import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'restartApp',
  order: 30,
  contracts: [],
  ungated: '重启按钮是工具不是外观；在不能重启的外壳（dsh web、预览）里它自己不出现',
  stylesheets: [{ file: 'restart-app.css', rank: 127 }],
  settingsRows: [{
    tab: 'general',
    rank: 70,
    key: 'restartNow',
    control: 'restartNow',
    title: 'restartTitle',
    desc: 'restartDesc',
  }],
  cases: [],
} satisfies FeatureManifest
