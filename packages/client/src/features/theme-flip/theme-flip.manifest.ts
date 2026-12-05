import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'themeFlip',
  order: 265,
  contracts: ['shell.dark-theme'],
  ungated: '宿主翻转主题时的过渡抑制；它必须在第一次翻转之前就在场，不能随设置页延迟加载',
  stylesheets: [
    { file: 'theme-flip.css', rank: 370 },
  ],
  cases: [],
} satisfies FeatureManifest
