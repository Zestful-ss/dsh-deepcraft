import { copy } from './copy'
import type { SettingsTab } from './settings-controls'

/** The Background tab's groups: window surface, wallpaper and the leaf shadows. Its rows come from the manifests. */
export function createSettingsBackgroundTab(): SettingsTab {
  return {
    id: 'background',
    label: () => copy('tabBackground'),
    groups: [
      { id: 'window', label: () => copy('groupWindow') },
      { id: 'wallpaper', label: () => copy('groupWallpaper') },
      { id: 'light', label: () => copy('groupLight') },
    ],
    rows: () => [],
  }
}
