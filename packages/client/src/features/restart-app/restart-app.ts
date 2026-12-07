import * as React from 'react'
import { RESTART_ROUTE, SIDEBAR_FOOTER_ACTION_SLOT } from '../../constants'
import { changeJson, readJson } from '../../shared/host-json'
import { featureCopy } from '../../core/i18n'
import { hostSlots } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './restart-app.manifest'
import COPY from './restart-app.copy.json'

/**
 * Restarting the desktop application from one button in the sidebar footer
 * and one row in the settings page.
 *
 * The harness gives the browser half no lifecycle API, and the shell restarts
 * itself only through its application menu, which nothing in the page can
 * reach. The host half's `/restart` route answers whether this generation can
 * be restarted (a desktop shell's host process) and performs it (D75); the
 * browser half only asks. In `dsh web` and the preview the route answers
 * `restart: null` — or nothing at all — and the button stays away rather than
 * sitting there dead.
 */

interface RestartAnswer {
  ok: boolean
  restart: null | { exe: string }
}

function copy(key: keyof typeof COPY, params?: Record<string, string | number>) {
  return featureCopy(COPY as never, key, params)
}

/** The restart glyph: a circular arrow, drawn inline because the primitives'
 * icons are versioned with the host and this button must render on every one. */
export function RestartGlyph(props: { size: number }) {
  const size = props.size
  return React.createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
    React.createElement('path', {
      d: 'M13.5 8a5.5 5.5 0 1 1-1.61-3.89',
      stroke: 'currentColor',
      strokeWidth: '1.4',
      strokeLinecap: 'round',
    }),
    React.createElement('path', {
      d: 'M13.6 1.9v2.6h-2.6',
      stroke: 'currentColor',
      strokeWidth: '1.4',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
  )
}

type Capability = 'unknown' | 'gone' | 'ready'
type Phase = 'idle' | 'busy' | 'failed'

/**
 * One restart press, shared by the footer button and the settings row: POST
 * the route and keep the busy label until the answer comes back. A restart
 * that works kills this page long before it could read the answer, so the
 * busy label is the last thing the reader sees; a failure is the one answer
 * worth reading.
 */
async function askRestart(): Promise<void> {
  await changeJson<{ ok: boolean }>(RESTART_ROUTE, { method: 'POST' })
}

export function useRestartCapability(): [Capability, Phase, () => void] {
  const [capability, setCapability] = React.useState<Capability>('unknown')
  const [phase, setPhase] = React.useState<Phase>('idle')
  React.useEffect(() => {
    let dead = false
    readJson<RestartAnswer>(RESTART_ROUTE)
      .then(answer => {
        if (!dead) setCapability(answer.restart === null ? 'gone' : 'ready')
      }, () => {
        // The route is older than this build or the host half is not there:
        // the page is unharmed, the button simply never appears (D12).
        if (!dead) setCapability('gone')
      })
    return () => { dead = true }
  }, [])
  const restart = React.useCallback(() => {
    setPhase(current => {
      if (current === 'busy') return current
      if (!window.confirm(copy('restartConfirm'))) return current
      askRestart().then(() => {
        // The answer always lands before the helper ends the tree: an `ok`
        // means the restart is armed, and the page stays on the busy label
        // for the second it has left.
      }, () => setPhase('failed'))
      return 'busy'
    })
  }, [])
  return [capability, phase, restart]
}

/** The sidebar footer's restart button: one icon, the host's action row's shape. */
export function RestartFooterButton() {
  const [capability, phase, restart] = useRestartCapability()
  if (capability !== 'ready') return null
  return React.createElement(
    'button',
    {
      type: 'button',
      className: 'dsh-deepcraft-restart-footer',
      'aria-label': copy('restartFooterLabel'),
      title: phase === 'failed' ? copy('restartFailed') : copy('restartFooterLabel'),
      'data-failed': phase === 'failed' ? '' : undefined,
      disabled: phase === 'busy',
      onClick: restart,
    },
    React.createElement(RestartGlyph, { size: 16 }),
  )
}

export function install(ctx: HostContext, _ui: FeatureUi<typeof manifest>) {
  if (typeof ctx.inject !== 'function') return () => {}
  const fiber = ctx.inject(['slots'], scope => {
    const slots = hostSlots(scope)
    if (slots === null || typeof slots.inject !== 'function') return
    scope.effect(() => slots.inject(SIDEBAR_FOOTER_ACTION_SLOT, () => slots.register(
      {
        name: SIDEBAR_FOOTER_ACTION_SLOT,
        id: 'dsh-deepcraft-restart',
        label() { return copy('restartFooterLabel') },
      },
      RestartFooterButton,
    )), 'dsh-deepcraft: restart button')
  })
  return () => {
    if (fiber && typeof fiber.dispose === 'function') fiber.dispose()
  }
}
