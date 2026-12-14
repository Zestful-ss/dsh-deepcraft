/**
 * Long plain-text pastes become the host's own quote node (D89): the draft
 * holds the full body, the composer shows the host's compact chip with its
 * hover preview, and the model receives the text as the Markdown blockquote
 * the host serializes. The paste listener binds to the composer card alone,
 * in capture ahead of the editor, and hands anything it does not qualify
 * straight through to the host's default paste.
 */
import * as React from 'react'
import { COMPOSER_INPUT_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { closestFrom } from '@dsh-deepcraft/engine/dom'
import { closestComposerCard, registerSlotEntry } from '@dsh-deepcraft/engine/host'
import type { HostContext, HostFiber } from '@dsh-deepcraft/engine/host'

/** The composer input actions this feature needs, as the host's `inputActions` slot prop carries them (0.3.0-rc.1, contract/input.ts). */
export interface HostComposerInputActions {
  captureInsertion(): { start: number, end: number, draftRev: number }
  insertQuote(text: string): boolean
}

/** The paste is long enough to quote (D89): 1200 UTF-16 code units or 16 logical lines of the LF-normalized text. */
export const PASTE_MIN_CHARACTERS = 1200
export const PASTE_MIN_LINES = 16

/**
 * Whether a plain-text paste qualifies for the quote intake (D89). A blank or
 * empty paste passes through. The count reads the text as the editor will
 * hold it — CRLF pairs and lone CRs normalized to one line feed — and a
 * single trailing newline's empty last line is no line of the paste.
 */
export function isLongTextPaste(text: string): boolean {
  if (text.trim() === '') return false
  const normalized = text.replace(/\r\n?/g, '\n')
  if (normalized.length >= PASTE_MIN_CHARACTERS) return true
  const body = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized
  if (body === '') return false
  return body.split('\n').length >= PASTE_MIN_LINES
}

/** What the overlay component receives through the session-scoped slot. */
interface OverlayProps {
  inputActions?: HostComposerInputActions
}

/**
 * The slot entry: one hidden span inside the composer card, which the paste
 * binding hangs off. The span carries nothing visible — the binding is the
 * feature — and the card the host renders around it is where the capture-phase
 * listener sits, so a paste anywhere outside this composer never reaches it.
 */
function LongPasteOverlay(props: OverlayProps) {
  const actions = props.inputActions
  const [seat, setSeat] = React.useState<HTMLElement | null>(null)
  React.useLayoutEffect(() => {
    if (seat === null || actions === undefined) return
    const card = closestComposerCard(seat)
    if (card === null) return
    const onPaste = (event: ClipboardEvent) => {
      handlePaste(event, card, actions)
    }
    card.addEventListener('paste', onPaste, true)
    return () => {
      card.removeEventListener('paste', onPaste, true)
    }
  }, [seat, actions])
  return React.createElement('span', {
    ref: setSeat,
    'data-dsh-deepcraft-quiet': '',
    'aria-hidden': 'true',
    style: { display: 'none' },
  })
}

/**
 * One paste event on a composer's card. Anything the intake does not claim —
 * short text, files, a selection being replaced, a prevented event, a session
 * the editor refuses — falls through to the host untouched.
 */
function handlePaste(event: ClipboardEvent, card: Element, actions: HostComposerInputActions) {
  if (!event.cancelable || event.defaultPrevented) return
  const input = closestFrom(event.target, COMPOSER_INPUT_SELECTOR)
  if (input === null || !card.contains(input)) return
  const data = event.clipboardData
  if (data === null || data.types.includes('Files') || data.files.length > 0) return
  const text = data.getData('text/plain')
  if (!isLongTextPaste(text)) return
  // Only a collapsed caret: a paste replacing a selection keeps the host's semantics.
  const insertion = actions.captureInsertion()
  if (insertion.start !== insertion.end) return
  let inserted = false
  try {
    inserted = actions.insertQuote(text)
  } catch (error) {
    reportError(error)
    // The write may have landed before the throw (the focus that follows it is
    // the host's second step): swallow the default paste then, or the text
    // arrives twice. An untouched draft keeps the original event.
    if (actions.captureInsertion().draftRev !== insertion.draftRev) {
      event.preventDefault()
      event.stopPropagation()
    }
    return
  }
  if (!inserted) return
  event.preventDefault()
  event.stopPropagation()
}

/**
 * Register the overlay in the host's conversation input slot. The fiber the
 * registration answers is the whole teardown: disposing it unmounts the span
 * and removes the card listener with it.
 */
export function installPasteQuotes(ctx: HostContext): () => void {
  const fiber: HostFiber | null = registerSlotEntry(ctx, 'dsh-deepcraft: long paste intake', 'conversation.input.overlay', {
    name: 'conversation.input.overlay',
    id: 'dsh-deepcraft-long-paste',
    order: 9000,
  }, LongPasteOverlay)
  return () => {
    if (fiber !== null && typeof fiber.dispose === 'function') fiber.dispose()
  }
}
