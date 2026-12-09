import * as reactDom from 'react-dom/client'
import { SESSION_ROW_MENU_BUTTON_SELECTOR, WORKSPACE_TREE_ROW_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { observeMatches, subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { hostSessions, hostWorkspaces } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import { QUIET_ATTR } from '../../constants'
import { confirmDelete } from './confirm'
import { copy } from './copy'
import { sessionDeleteButton } from './delete-button'

/**
 * The delete button on the host's own workspace rows (D86).
 *
 * Deletion used to exist only on the recent block's own rows, so a
 * conversation older than the recent window had no delete entry anywhere.
 * The host draws its workspace tree itself, so this decorator follows those
 * rows with the observation bus and puts the same trash button before each
 * row's menu button. Eligibility mirrors the shared block rows: the session
 * exists in the host list, is no blank placeholder or subagent child, and is
 * not archived. The row's own opening is untouched — the button stops the
 * click's propagation, like the blocks' button.
 *
 * The host being React, a decorated row can be replaced wholesale on
 * re-render (the injected button goes with it) or keep its node with the
 * foreign child dropped; either way the marker attribute is gone with the
 * decoration, and the next pass decorates the row again. Own injections
 * carry the quiet attribute, so the bus does not report them back.
 */

/** The row marker this decorator writes and its stylesheet reads. */
const DECORATED_ATTR = 'data-dsh-deepcraft-host-row-delete'

/** The marker for a host row this page deleted: its stylesheet keeps it hidden. */
const GONE_ATTR = 'data-dsh-deepcraft-host-row-gone'

/** Everything the decorator needs from the recent feature that hosts it. */
export interface HostRowDeleteHooks {
  /** Called once the host half has removed one host row's record. */
  onDeleted(sessionId: string): void
  /** Whether this page already deleted the id: the live agent keeps its summary alive in the host list until the host process ends, so the row stays hidden for this page session (D86). */
  isDeleted(sessionId: string): boolean
}

/**
 * One rendered delete button, kept in a detached holder as the clone source
 * for host rows. React renders asynchronously, so the holder's button appears
 * on a later pass; a decoration pass that arrives first simply leaves that
 * row for the next one.
 */

/**
 * Follow the host's workspace session rows and give each its delete button.
 *
 * @param ctx - the client context the host services are read through.
 * @returns the handle whose `sync` re-runs one decoration pass (data changes)
 *     and whose `dispose` stops both subscriptions and strips every
 *     decoration this install placed.
 */
export function installHostRowDelete(ctx: HostContext, hooks: HostRowDeleteHooks) {
  const watch = observeMatches<HTMLElement>(WORKSPACE_TREE_ROW_SELECTOR)
  let disposed = false
  const templateHolder = document.createElement('div')
  const templateRoot = reactDom.createRoot(templateHolder)
  templateRoot.render(sessionDeleteButton({ title: '', sessionId: '', onDeleted() {} }))

  /** The clone source button, once React has rendered it into the holder. */
  function templateButton(): HTMLButtonElement | null {
    const node = templateHolder.querySelector('button')
    return node instanceof HTMLButtonElement ? node : null
  }

  /** Whether one host row may carry the delete button right now. */
  function eligible(id: string): boolean {
    const sessions = hostSessions(ctx)
    const workspaces = hostWorkspaces(ctx)
    const list = sessions?.list.getSnapshot()
    if (list === undefined || list.phase !== 'ready') return false
    const summary = list.byId[id]
    if (summary === undefined || summary.blank === true || summary.origin === 'subagent') return false
    const archived = workspaces?.list.getSnapshot().archivedSessionIds ?? []
    return !archived.includes(id)
  }

  /** The durable title for one row's confirmation card. */
  function titleOf(id: string): string {
    return hostSessions(ctx)?.list.getSnapshot().byId[id]?.displayTitle ?? ''
  }

  /** Take one row's decoration down, if it stands. */
  function strip(row: HTMLElement) {
    for (const node of row.querySelectorAll('.dsh-deepcraft-session-delete')) {
      if (node.hasAttribute(QUIET_ATTR)) node.remove()
    }
    row.removeAttribute(DECORATED_ATTR)
  }

  /** Decorate one host row, if it is a deletable session row still undecorated. */
  function decorateRow(row: HTMLElement) {
    const key = row.getAttribute('data-row-key')
    if (key === null || !key.startsWith('session:')) return
    const id = key.slice('session:'.length)
    if (id === '') return
    // The skin's own blocks carry their rows under a section marked with
    // this attribute; those rows already carry the button from React.
    for (let ancestor: HTMLElement | null = row; ancestor !== null; ancestor = ancestor.parentElement) {
      if (ancestor.hasAttribute('data-dsh-deepcraft-session-block')) return
      if (ancestor === document.body) break
    }
    if (hooks.isDeleted(id)) {
      strip(row)
      row.setAttribute(GONE_ATTR, '')
      return
    }
    row.removeAttribute(GONE_ATTR)
    if (!eligible(id)) {
      strip(row)
      return
    }
    if (row.hasAttribute(DECORATED_ATTR)) return
    const menu = row.querySelector(SESSION_ROW_MENU_BUTTON_SELECTOR)
    if (menu === null || menu.parentNode === null) return
    const template = templateButton()
    if (template === null) return
    const button = template.cloneNode(true) as HTMLButtonElement
    const label = copy('deleteSession', { title: titleOf(id) })
    button.setAttribute('aria-label', label)
    button.setAttribute('title', label)
    button.setAttribute(QUIET_ATTR, '')
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      event.preventDefault()
      confirmDelete({
        anchor: button,
        title: titleOf(id),
        sessionId: id,
        onDeleted() {
          strip(row)
          hooks.onDeleted(id)
        },
      })
    })
    // The menu button sits in the row's trailing-actions container, not
    // necessarily as the row's own child: the delete button stands in that
    // same container, immediately before the menu button.
    menu.parentNode.insertBefore(button, menu)
    row.setAttribute(DECORATED_ATTR, '')
  }

  /** Decorate the rows the host currently draws. One row failing must not stop the pass. */
  function decorate() {
    if (disposed) return
    const rows = watch.all()
    for (let i = 0; i < rows.length; i += 1) {
      try {
        decorateRow(rows[i])
      } catch (error) {
        reportError(error)
      }
    }
  }

  const offMutations = subscribeMutations(document.body, { childList: true, subtree: true, skipQuiet: true }, decorate)

  decorate()

  return {
    sync: decorate,
    dispose() {
      disposed = true
      offMutations()
      const rows = watch.all()
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i]
        if (row.hasAttribute(DECORATED_ATTR)) strip(row)
        if (row.hasAttribute(GONE_ATTR)) row.removeAttribute(GONE_ATTR)
      }
      watch.release()
      templateRoot.unmount()
    },
  }
}
