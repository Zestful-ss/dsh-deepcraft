import { copy } from './copy'
import type { SettingsTab } from './settings-controls'

/** The Conversation tab's rows come from the conversation-progress and long-text manifests. */
export function createSettingsConversationTab(): SettingsTab {
  return { id: 'conversation', label: () => copy('tabConversation'), rows: () => [] }
}
