import * as React from 'react'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives'
import { confirmDelete } from './confirm'
import { copy } from './copy'

/**
 * The one delete button every session row carries (D86).
 *
 * Recent rows, pinned rows and decorated host rows all press the same
 * confirmation card for the same stored-conversation deletion, so the button
 * — its trash icon, its accessible name, and the click that stops the row's
 * own opening — is built once here. React rows render it directly; the host
 * rows are drawn by the host, so their decorator clones this button's DOM
 * form and wires the same confirmation by hand (host-rows.ts).
 */

/**
 * One row's delete button, drawn before the row's menu button.
 *
 * @param title - the conversation's title, as the card and its label say it.
 * @param sessionId - the conversation the confirm button deletes.
 * @param onDeleted - called once the host half has removed the record.
 */
export function sessionDeleteButton(options: { title: string, sessionId: string, onDeleted(): void }): React.ReactElement {
  return React.createElement('button', {
    type: 'button',
    className: 'dsh-deepcraft-session-delete',
    'aria-label': copy('deleteSession', { title: options.title }),
    title: copy('deleteSession', { title: options.title }),
    onClick(event: React.MouseEvent<HTMLButtonElement>) {
      event.stopPropagation()
      confirmDelete({
        anchor: event.currentTarget,
        title: options.title,
        sessionId: options.sessionId,
        onDeleted: options.onDeleted,
      })
    },
  }, React.createElement(primitives.IconTrashOutlineRegular, { size: 14 }))
}
