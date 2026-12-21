import { copy } from './copy'
import { brandRows } from './settings-brand'
import type { SettingsTab } from './settings-controls'

/** The Brand tab: name, mark, wordmark and how the images are inked. The accent stays under Colours. */
export function createSettingsBrandTab(): SettingsTab {
  return { id: 'brand', label: () => copy('tabBrand'), rows: brandRows }
}
