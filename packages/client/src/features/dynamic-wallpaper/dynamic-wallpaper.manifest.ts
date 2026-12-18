import type { FeatureManifest } from '../../core/feature'

export default {
  id: 'dynamicWallpaper',
  order: 147,
  contracts: [],
  pref: 'wallpaperSource',
  prefValues: ['dynamic'],
  stylesheets: [
    { file: 'dynamic-wallpaper.css', rank: 374 },
  ],
  settingsRows: [{
    tab: 'appearance',
    rank: 70,
    pref: 'wallpaperDynamicId',
    parent: 'wallpaperSource',
    title: 'dynamicWallpaperTitle',
    desc: 'dynamicWallpaperDesc',
    choiceLabels: {
      'aurora-drift': 'dynamicWallpaperAurora',
      'nebula-flow': 'dynamicWallpaperNebula',
      'lumen-lattice': 'dynamicWallpaperLattice',
    },
  }, {
    tab: 'appearance',
    rank: 71,
    pref: 'wallpaperDynamicRandom',
    parent: 'wallpaperSource',
    title: 'dynamicWallpaperRandomTitle',
    desc: 'dynamicWallpaperRandomDesc',
  }],
  cases: [],
} satisfies FeatureManifest
