import { SESSION_ROW_ACTION_SLOT } from '../../constants'
import { registerSlotEntry } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './row-actions.manifest'

/**
 * The session row's hover strip keeps the actions the reader reaches for first.
 * Muting and archiving already stand in the same session's "..." menu — the
 * host registers archive there and dsh-notify-me registers mute — so their row
 * buttons are shadowed with empty entries at a lower priority. The menu stays
 * untouched; a host without either entry simply shows one less shadow.
 */

/** One hover action that also stands in the session menu, with the cell values its owner registered. */
const MENU_FIRST_ROW_ACTIONS = [
  { id: 'archive', order: 100 },
  { id: 'dsh-notify-me-mute', order: 20 },
] as const

/** An empty entry: it keeps the cell out of the row strip while the menu keeps the action. */
function HiddenRowAction() {
  return null
}

export function install(ctx: HostContext, _ui: FeatureUi<typeof manifest>) {
  const fibers = MENU_FIRST_ROW_ACTIONS.map(entry => registerSlotEntry(
    ctx,
    `dsh-deepcraft: condensed ${entry.id} row action`,
    SESSION_ROW_ACTION_SLOT,
    {
      name: SESSION_ROW_ACTION_SLOT,
      id: entry.id,
      order: entry.order,
      priority: -1,
    },
    HiddenRowAction,
  ))
  return () => {
    for (let i = fibers.length - 1; i >= 0; i -= 1) {
      const fiber = fibers[i]
      if (fiber && typeof fiber.dispose === 'function') fiber.dispose()
    }
  }
}
