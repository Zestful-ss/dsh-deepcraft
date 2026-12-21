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
    tab: 'background',
    group: 'wallpaper',
    rank: 35,
    pref: 'wallpaperDynamicId',
    parent: 'wallpaperSource',
    title: 'dynamicWallpaperTitle',
    desc: 'dynamicWallpaperDesc',
    visibleWhen: [{ pref: 'wallpaperSource', values: ['dynamic'] }],
    choiceLabels: {
      'aurora-drift': 'dynamicWallpaperAurora',
      'nebula-flow': 'dynamicWallpaperNebula',
      'lumen-lattice': 'dynamicWallpaperLattice',
    },
  }, {
    tab: 'background',
    group: 'wallpaper',
    rank: 36,
    pref: 'wallpaperDynamicRandom',
    parent: 'wallpaperSource',
    title: 'dynamicWallpaperRandomTitle',
    desc: 'dynamicWallpaperRandomDesc',
    visibleWhen: [{ pref: 'wallpaperSource', values: ['dynamic'] }],
  }],
  cases: [],
} satisfies FeatureManifest
