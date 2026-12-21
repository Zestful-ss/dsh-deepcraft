import { copy } from './copy'
import type { SettingsTab } from './settings-controls'

/** The Companion tab's rows come from the mascot manifest. */
export function createSettingsCompanionTab(): SettingsTab {
  return { id: 'companion', label: () => copy('tabCompanion'), rows: () => [] }
}
