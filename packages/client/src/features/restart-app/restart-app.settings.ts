import * as React from 'react'
import { featureCopy } from '../../core/i18n'
import type { SettingsRowView } from '../../core/feature'
import { RestartGlyph, useRestartCapability } from './restart-app'
import COPY from './restart-app.copy.json'

/**
 * The settings row's own control: the same press the sidebar footer's button
 * makes, in the row's action seat. Where the route answers no shell, the row
 * keeps a disabled control that says so through the title — the settings page
 * is the one place a reader goes looking for it.
 */

function copy(key: keyof typeof COPY, params?: Record<string, string | number>) {
  return featureCopy(COPY as never, key, params)
}

function RestartNowControl(props: SettingsRowView) {
  const [capability, phase, restart] = useRestartCapability()
  const dead = capability === 'gone'
  return React.createElement(
    'button',
    {
      type: 'button',
      className: 'dsh-deepcraft-settings-action dsh-deepcraft-restart-action',
      disabled: props.disabled || dead || capability === 'unknown' || phase === 'busy',
      'data-failed': phase === 'failed' ? '' : undefined,
      title: dead
        ? copy('restartDesc')
        : phase === 'failed'
          ? copy('restartFailed')
          : undefined,
      onClick: restart,
    },
    React.createElement(RestartGlyph, { size: 13 }),
    React.createElement('span', {}, phase === 'busy' ? copy('restartWorking') : copy('restartAction')),
  )
}

/** The controls one feature's settings rows draw themselves (D72). */
export const controls = {
  restartNow: RestartNowControl,
}
