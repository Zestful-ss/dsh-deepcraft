/**
 * Long-text interactions (D89): the folding of sent long user messages and
 * the quote intake of long pastes, switched together. While dsh-npie-fold
 * runs on the page it owns these behaviours: its live stylesheet under the
 * document head is the verdict, and both behaviours stand down for it for as
 * long as the mark stays (D89).
 */
import { NPIE_FOLD_STYLE_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { subscribeMutations } from '@dsh-deepcraft/engine/bus'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './long-text.manifest'
import { installMessageFolding } from './message-folding'
import { installPasteQuotes } from './paste-quotes'

export function install(ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let stopFolding: (() => void) | null = null
  let stopPaste: (() => void) | null = null
  let active = true

  function behavioursUp() {
    if (stopFolding === null) stopFolding = installMessageFolding(ui)
    if (stopPaste === null) stopPaste = installPasteQuotes(ctx)
  }

  function behavioursDown() {
    // One teardown throwing must not strand the other behaviour (D12).
    if (stopFolding !== null) {
      const stop = stopFolding
      stopFolding = null
      try { stop() } catch (error) { reportError(error) }
    }
    if (stopPaste !== null) {
      const stop = stopPaste
      stopPaste = null
      try { stop() } catch (error) { reportError(error) }
    }
  }

  function npieFoldRunning() {
    return document.head.querySelector(NPIE_FOLD_STYLE_SELECTOR) !== null
  }

  /** Bring the behaviours in line with the mark: up while the other plugin is away, down while it runs. */
  function reconcile() {
    if (!active) return
    if (npieFoldRunning()) behavioursDown()
    else behavioursUp()
  }

  // The mark's presence is read fresh off the head on every batch: no cached
  // verdict can drift from the sheet the other plugin actually keeps.
  const stopWatch = subscribeMutations(document.head, { childList: true }, reconcile)

  reconcile()

  return () => {
    active = false
    stopWatch()
    behavioursDown()
  }
}
