import * as React from 'react'
import { hostCtx } from '../../core/host-context'
import { hostChatForm, watchChatForm } from '@dsh-deepcraft/engine/host'
import type { HostConfigForm } from '@dsh-deepcraft/contracts/services'
import type { SettingsRowView } from '../../core/feature'
import {
  applyConversationPreset, chatFormReadiness, disableConversationProgress, enableConversationProgress,
  matchesPreset, readPresetState, subscribePresetState,
} from './preset'
import type { PresetSubmissionState } from './preset'
import { copy } from './copy'

/**
 * The settings row's control (D90): follows the host chat form and the page's
 * preferences, sharing one in-flight submission per form with the other
 * settings seat. Rendering never writes; the host form's absence only disables
 * the operations that need it.
 */
function ConversationProgressControl(props: SettingsRowView) {
  const [bound, setBound] = React.useState<{ form: HostConfigForm | null, version: number }>({
    form: hostCtx === null ? null : hostChatForm(hostCtx),
    version: 0,
  })
  const form = bound.form

  React.useEffect(() => {
    if (hostCtx === null) return undefined
    return watchChatForm(hostCtx, next => {
      setBound(previous => ({ form: next, version: previous.version + 1 }))
    })
  }, [])

  const subscribe = React.useCallback((listener: () => void) => subscribePresetState(form, listener), [form])
  const snapshot = React.useCallback(() => readPresetState(form), [form])
  const submission: PresetSubmissionState = React.useSyncExternalStore(subscribe, snapshot, snapshot)

  const enabled = props.prefs.conversationProgress === true
  const hostSnapshot = form === null ? null : form.getSnapshot()
  const readiness = chatFormReadiness(form, hostSnapshot)
  const matched = matchesPreset(hostSnapshot?.value)
  const busy = submission.busy

  let statusText: string | null = null
  if (submission.notice !== null) statusText = copy(submission.notice)
  else if (busy) statusText = copy('saving')
  else if (enabled && readiness === 'ready' && !matched) statusText = copy('paused')
  else if (readiness !== 'ready') statusText = copy(readiness)

  const guard = () => {
    if (typeof document === 'undefined' || !document.body.hasAttribute('data-dsh-deepcraft')) return false
    if (form === null) return hostCtx === null || hostChatForm(hostCtx) === null
    return hostCtx !== null && hostChatForm(hostCtx) === form
  }

  const buttons: React.ReactElement[] = []
  if (!matched) {
    buttons.push(React.createElement(
      'button',
      {
        key: 'apply',
        type: 'button',
        className: 'dsh-deepcraft-settings-action dsh-deepcraft-progress-action',
        disabled: props.disabled || busy || readiness !== 'ready' || form === null,
        onClick() {
          if (form === null) return
          void applyConversationPreset(form, guard)
        },
      },
      copy('applyPreset'),
    ))
  } else if (!enabled) {
    buttons.push(React.createElement(
      'button',
      {
        key: 'enable',
        type: 'button',
        className: 'dsh-deepcraft-settings-action dsh-deepcraft-progress-action',
        disabled: props.disabled || busy,
        onClick() { void enableConversationProgress(form, guard) },
      },
      copy('enableProgress'),
    ))
  }
  if (enabled) {
    buttons.push(React.createElement(
      'button',
      {
        key: 'disable',
        type: 'button',
        className: 'dsh-deepcraft-settings-action dsh-deepcraft-progress-action',
        disabled: props.disabled || busy,
        onClick() { void disableConversationProgress(form, guard) },
      },
      copy('disableProgress'),
    ))
  }

  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-progress-control' },
    React.createElement('div', { className: 'dsh-deepcraft-progress-actions' }, buttons),
    statusText === null ? null : React.createElement('div', { className: 'dsh-deepcraft-progress-status', role: 'status' }, statusText),
  )
}

/** The controls one feature's settings rows draw themselves (D72). */
export const controls = {
  conversationProgress: ConversationProgressControl,
}
