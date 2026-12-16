/**
 * Conversation progress aggregation (D90): while a turn runs and the host's
 * chat form carries the applied Codex preset, each running region follows its
 * open turn, folds older recognised rows behind one reveal button, and keeps
 * the latest explanation and current action readable.
 */
import { CHAT_RUNNING_SELECTOR, CONVERSATION_SCROLL_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { observeMatches } from '@dsh-deepcraft/engine/bus'
import { hostChatForm, watchChatForm } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { HostConfigForm } from '@dsh-deepcraft/contracts/services'
import type { FeatureUi } from '../../core/feature'
import type manifest from './conversation-progress.manifest'
import { matchesPreset } from './preset'
import { createLiveView } from './live-view'
import type { LiveView } from './live-view'

export function install(ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let active = true
  let armed = false
  let form: HostConfigForm | null = hostChatForm(ctx)
  let stopForm: (() => void) | null = null
  const views = new Map<HTMLElement, LiveView>()
  const matches = observeMatches<HTMLElement>(CHAT_RUNNING_SELECTOR)
  const schedule = () => { ui.schedule?.() }

  function disposeViews() {
    for (const view of views.values()) view.dispose()
    views.clear()
  }

  function formWants() {
    if (form === null) return false
    const snapshot = form.getSnapshot()
    return snapshot.status === 'ready' && matchesPreset(snapshot.value)
  }

  function reconcile() {
    if (!active) return
    if (!formWants()) {
      armed = false
      disposeViews()
      return
    }
    armed = true
    schedule()
  }

  function liveRows() {
    const found: HTMLElement[] = []
    for (const element of matches.all()) {
      if (!element.isConnected) continue
      if (element.closest(CONVERSATION_SCROLL_SELECTOR) === null) continue
      found.push(element)
    }
    return found
  }

  function measure() {
    if (!active) return
    if (!armed) {
      if (!formWants()) {
        if (views.size > 0) disposeViews()
        return
      }
      armed = true
    }
    const live = liveRows()
    const kept = new Set(live)
    for (const [element, view] of [...views]) {
      if (kept.has(element)) continue
      view.dispose()
      views.delete(element)
    }
    for (const element of live) {
      let view = views.get(element)
      if (view === undefined) {
        view = createLiveView(ctx, element, schedule)
        views.set(element, view)
      }
      view.measure()
    }
  }

  function sync() {
    if (!active || !armed) return
    for (const view of views.values()) view.sync()
  }

  const handle = {
    measure,
    sync,
    onCopyChange() { schedule() },
    onKey(event: KeyboardEvent) {
      if (!active || !armed) return
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'f') return
      for (const view of views.values()) view.reveal()
    },
  }
  ui.conversationProgress = handle
  stopForm = watchChatForm(ctx, next => {
    if (!active) return
    form = next
    reconcile()
  })
  reconcile()
  schedule()

  return () => {
    if (!active) return
    active = false
    armed = false
    if (stopForm !== null) {
      stopForm()
      stopForm = null
    }
    disposeViews()
    matches.release()
    if (ui.conversationProgress === handle) delete ui.conversationProgress
  }
}
