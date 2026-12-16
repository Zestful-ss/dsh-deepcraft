/**
 * One running turn's temporary progress presentation (D90): while the turn is
 * open, keep the latest explanation and current action in view and hide older
 * recognised rows behind one reveal button; once the host mounts its settled
 * completion control, take every mark away and hand the turn back untouched.
 */
import {
  CHAT_FLOW_KEY_ATTRIBUTE, CHAT_FLOW_KIND_ATTRIBUTE, CHAT_FLOW_SELECTOR, CHAT_GROUP_PART_ATTRIBUTE,
  CHAT_HOLDING_ATTRIBUTE, CHAT_SHIMMER_ATTRIBUTE, CHAT_STREAMING_ATTRIBUTE, CHAT_TURN_ATTRIBUTE,
  CONVERSATION_SCROLL_SELECTOR, CONVERSATION_SESSION_ATTRIBUTE, PROCESS_ACTIVITY_ATTRIBUTE,
  STEP_PROCESS_ATTRIBUTE, STEP_PROCESS_BODY_SELECTOR, TURN_PROCESS_SELECTOR,
} from '@dsh-deepcraft/contracts/dom'
import { subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { buildElement, setAttributeIfChanged } from '@dsh-deepcraft/engine/dom'
import { findChatTarget } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { HostChatTarget } from '@dsh-deepcraft/contracts/services'
import { copy } from './copy'
import { progressPhase, selectProgress } from './focus'
import type { ProgressPhase, ProgressRow, ProgressSelection } from './focus'

/** The row wrapper marks for rows folded into the earlier record, and the button's class. */
const EARLIER_ATTRIBUTE = 'data-dsh-deepcraft-progress-earlier'
const THINKING_ATTRIBUTE = 'data-dsh-deepcraft-progress-thinking'
const HISTORY_CLASS = 'dsh-deepcraft-progress-history'
const LABEL_CLASS = 'dsh-deepcraft-progress-label'
const QUIET_ATTRIBUTE = 'data-dsh-deepcraft-quiet'
const OWNED_ID_PREFIX = 'dsh-deepcraft-progress-aria-'

/** Ids this feature assigns to earlier rows without a host id, unique across views. */
let nextOwnedId = 0

interface GroupInfo {
  button: HTMLButtonElement
  body: HTMLElement
  expanded: boolean
  shimmer: boolean
  activity: string
}

interface RowInfo {
  element: HTMLElement
  row: ProgressRow
  flowKey: string
  group: GroupInfo | null
}

interface ScanResult {
  ok: boolean
  anchor: HTMLElement | null
  rows: RowInfo[]
}

/** A header button's direct child carrying `attribute`: the title's active text layer sits there. */
function hasDirectChildAttribute(parent: Element, attribute: string) {
  for (let child = parent.firstElementChild; child !== null; child = child.nextElementSibling) {
    if (child.hasAttribute(attribute)) return true
  }
  return false
}

/** One recognised process group's header and body, or null when any key identity is missing. */
function readGroup(row: HTMLElement): GroupInfo | null {
  const buttons = row.querySelectorAll<HTMLButtonElement>(`button[${PROCESS_ACTIVITY_ATTRIBUTE}]`)
  let button: HTMLButtonElement | null = null
  for (let i = 0; i < buttons.length; i++) {
    const candidate = buttons[i]
    if (candidate.closest(`[${STEP_PROCESS_ATTRIBUTE}]`) !== row) continue
    if (button !== null) return null
    button = candidate
  }
  if (button === null) return null
  // A flat host view hides the group header (verbose or detailed); preserve its original presentation.
  if (button.closest('[hidden]') !== null) return null
  const controls = button.getAttribute('aria-controls')
  if (controls === null || controls === '') return null
  const body = document.getElementById(controls)
  if (!(body instanceof HTMLElement)) return null
  if (!row.contains(body) || !body.matches(STEP_PROCESS_BODY_SELECTOR)) return null
  if (body.closest(`[${STEP_PROCESS_ATTRIBUTE}]`) !== row) return null
  const expanded = button.getAttribute('aria-expanded')
  if (expanded !== 'true' && expanded !== 'false') return null
  return {
    button,
    body,
    expanded: expanded === 'true',
    shimmer: hasDirectChildAttribute(button, CHAT_SHIMMER_ATTRIBUTE),
    activity: button.getAttribute(PROCESS_ACTIVITY_ATTRIBUTE) ?? '',
  }
}

/**
 * Walk the top-level siblings before the running row back to this turn's
 * `turn-process` anchor, then classify them in host order. Any missing key
 * identity, unknown row, user input or other boundary is kept as a boundary
 * row so the selection falls back to the host's full view.
 */
function scanTurn(running: HTMLElement, turnNumber: number): ScanResult {
  if (running.parentElement === null) return { ok: false, anchor: null, rows: [] }
  const turnText = String(turnNumber)
  const collected: HTMLElement[] = []
  let anchor: HTMLElement | null = null
  for (let node = running.previousElementSibling; node !== null; node = node.previousElementSibling) {
    if (!(node instanceof HTMLElement)) continue
    if (node.classList.contains(HISTORY_CLASS)) continue
    const kind = node.getAttribute(CHAT_FLOW_KIND_ATTRIBUTE)
    if (kind === 'turn-process') {
      if (node.getAttribute(CHAT_TURN_ATTRIBUTE) === turnText) anchor = node
      break
    }
    collected.push(node)
  }
  if (anchor === null) return { ok: false, anchor: null, rows: [] }
  collected.reverse()
  const rows: RowInfo[] = []
  for (const element of collected) {
    if (element.getAttribute(CHAT_TURN_ATTRIBUTE) !== turnText) {
      rows.push({ element, row: { kind: 'boundary' }, flowKey: '', group: null })
      continue
    }
    const kind = element.getAttribute(CHAT_FLOW_KIND_ATTRIBUTE)
    const part = element.getAttribute(CHAT_GROUP_PART_ATTRIBUTE)
    const flowKey = element.getAttribute(CHAT_FLOW_KEY_ATTRIBUTE)
    if (kind === 'assistant-step' && part === 'response' && flowKey !== null && flowKey !== '') {
      const streaming = element.querySelector(`[${CHAT_STREAMING_ATTRIBUTE}]`) !== null
      rows.push({ element, row: { kind: 'reply', streaming }, flowKey, group: null })
      continue
    }
    if (element.hasAttribute(STEP_PROCESS_ATTRIBUTE)) {
      const group = readGroup(element)
      if (flowKey === null || flowKey === '' || group === null) {
        rows.push({ element, row: { kind: 'boundary' }, flowKey: flowKey ?? '', group: null })
        continue
      }
      rows.push({ element, row: { kind: 'group', live: group.shimmer, expanded: group.expanded }, flowKey, group })
      continue
    }
    rows.push({ element, row: { kind: 'boundary' }, flowKey: flowKey ?? '', group: null })
  }
  return { ok: true, anchor, rows }
}

/** Whether focus or a non-empty selection sits inside any row that is about to be folded. */
function protectedByReader(elements: readonly HTMLElement[]) {
  if (elements.length === 0) return false
  const active = document.activeElement
  if (active instanceof Node && elements.some(element => element.contains(active))) return true
  const selection = window.getSelection()
  if (selection === null || selection.isCollapsed || selection.rangeCount === 0) return false
  const range = selection.getRangeAt(0)
  return elements.some((element) => {
    try {
      return range.intersectsNode(element)
    } catch {
      return false
    }
  })
}

export interface LiveView {
  measure(): void
  sync(): void
  reveal(): void
  dispose(): void
}

/**
 * Create one view for one running status row. The view follows the turn's chat
 * target and binding, reads its classification only when structure or state
 * changed, and writes only its own marks, button, label and temporary ids.
 */
export function createLiveView(ctx: HostContext, running: HTMLElement, schedule: () => void): LiveView {
  let active = true
  let disposed = false
  let sessionId: string | null = null
  let target: HostChatTarget | null = null
  let stopTarget: (() => void) | null = null
  let turnNumber: number | null = null
  let dirty = true
  let revealed = false
  let resetPending = false
  let previousEarlierKeys = new Set<string>()
  let rows: RowInfo[] = []
  let selection: ProgressSelection = { earlier: [], current: null }
  let phase: ProgressPhase = 'release'
  let anchor: HTMLElement | null = null
  let status: string | undefined

  const markedEarlier = new Set<HTMLElement>()
  const ownedIds = new Map<HTMLElement, string>()
  let button: HTMLButtonElement | null = null
  let labeledButton: HTMLButtonElement | null = null
  let labelElement: HTMLSpanElement | null = null

  function resetState() {
    resetPending = true
    revealed = false
    previousEarlierKeys = new Set()
    rows = []
    selection = { earlier: [], current: null }
    anchor = null
    dirty = true
  }

  function onTargetChange() {
    if (!active) return
    schedule()
  }

  function onMutations(records: MutationRecord[]) {
    if (!active) return
    let changed = false
    const parent = running.parentElement
    for (const record of records) {
      if (record.type === 'attributes') {
        changed = true
        break
      }
      if (record.type === 'childList' && (record.target === parent || !running.isConnected)) {
        changed = true
        break
      }
    }
    if (!changed) return
    dirty = true
    schedule()
  }

  const watchRoot = running.closest(`[${CONVERSATION_SESSION_ATTRIBUTE}]`)
    ?? running.closest(CONVERSATION_SCROLL_SELECTOR)
    ?? running.parentElement
  const stopMutations = watchRoot === null ? null : subscribeMutations(watchRoot, {
    childList: true,
    subtree: true,
    skipQuiet: true,
    attributeFilter: [
      CONVERSATION_SESSION_ATTRIBUTE,
      CHAT_TURN_ATTRIBUTE,
      CHAT_FLOW_KIND_ATTRIBUTE,
      CHAT_FLOW_KEY_ATTRIBUTE,
      CHAT_GROUP_PART_ATTRIBUTE,
      STEP_PROCESS_ATTRIBUTE,
      PROCESS_ACTIVITY_ATTRIBUTE,
      CHAT_STREAMING_ATTRIBUTE,
      CHAT_SHIMMER_ATTRIBUTE,
      CHAT_HOLDING_ATTRIBUTE,
      'aria-expanded',
      'aria-controls',
      'hidden',
    ],
  }, onMutations)

  function onHistoryClick() {
    if (!active || phase !== 'live') return
    revealed = !revealed
    applySync()
    schedule()
  }

  function removeButton() {
    if (button === null) return
    button.removeEventListener('click', onHistoryClick)
    button.remove()
    button = null
  }

  function clearLabel() {
    if (labeledButton !== null) labeledButton.toggleAttribute(THINKING_ATTRIBUTE, false)
    if (labelElement !== null) labelElement.remove()
    labeledButton = null
    labelElement = null
  }

  function cleanupOwnedIds(needed: ReadonlySet<HTMLElement>) {
    for (const [element, id] of [...ownedIds]) {
      if (needed.has(element)) continue
      if (element.id === id) element.removeAttribute('id')
      ownedIds.delete(element)
    }
  }

  function clearDom() {
    for (const element of markedEarlier) element.removeAttribute(EARLIER_ATTRIBUTE)
    markedEarlier.clear()
    removeButton()
    clearLabel()
    cleanupOwnedIds(new Set())
  }

  function ensureEarlierIds(indices: readonly number[]) {
    const ids: string[] = []
    for (const index of indices) {
      const element = rows[index]?.element
      if (element === undefined) continue
      let id = element.id
      if (id === '') {
        id = ownedIds.get(element) ?? `${OWNED_ID_PREFIX}${++nextOwnedId}`
        ownedIds.set(element, id)
        element.setAttribute('id', id)
      }
      ids.push(id)
    }
    return ids
  }

  function updateThinkingLabel() {
    const current = selection.current === null ? undefined : rows[selection.current]
    const group = current?.group ?? null
    const wanted = phase === 'live' && !revealed && current !== undefined
      && current.row.kind === 'group' && current.row.live
      && group !== null && !group.expanded && group.activity === 'thinking' && group.shimmer
      && current.element.isConnected && group.button.isConnected
    const next = wanted ? (group as GroupInfo).button : null
    if (labeledButton !== null && labeledButton !== next) clearLabel()
    if (next === null) {
      if (labeledButton !== null) clearLabel()
      return
    }
    if (labeledButton !== next) {
      labeledButton = next
      next.toggleAttribute(THINKING_ATTRIBUTE, true)
    }
    const text = copy('thinking')
    if (labelElement === null) {
      labelElement = buildElement('span', LABEL_CLASS)
      labelElement.setAttribute(QUIET_ATTRIBUTE, '')
      labelElement.textContent = text
      next.appendChild(labelElement)
    } else {
      if (labelElement.parentElement !== next) next.appendChild(labelElement)
      if (labelElement.textContent !== text) labelElement.textContent = text
    }
  }

  function applySync() {
    if (!active) return
    if (resetPending) {
      clearDom()
      resetPending = false
    }
    if (phase === 'release') {
      clearDom()
      revealed = false
      previousEarlierKeys = new Set()
      rows = []
      selection = { earlier: [], current: null }
      anchor = null
      dirty = true
      return
    }
    if (phase === 'hold') return
    if (!running.isConnected) {
      clearDom()
      return
    }

    const wanted = new Set<HTMLElement>()
    if (!revealed) {
      for (const index of selection.earlier) {
        const info = rows[index]
        if (info !== undefined && info.element.isConnected) wanted.add(info.element)
      }
    }
    for (const element of [...markedEarlier]) {
      if (wanted.has(element)) continue
      element.removeAttribute(EARLIER_ATTRIBUTE)
      markedEarlier.delete(element)
    }
    for (const element of wanted) {
      if (markedEarlier.has(element)) continue
      element.setAttribute(EARLIER_ATTRIBUTE, '')
      markedEarlier.add(element)
    }

    const hasEarlier = selection.earlier.length > 0
    if (hasEarlier) {
      const first = rows[0]?.element
      const parent = first?.parentElement ?? null
      if (first !== undefined && parent !== null) {
        if (button === null) {
          button = buildElement('button', HISTORY_CLASS)
          button.type = 'button'
          button.setAttribute(QUIET_ATTRIBUTE, '')
          button.addEventListener('click', onHistoryClick)
        }
        if (button.parentElement !== parent || button.nextElementSibling !== first) parent.insertBefore(button, first)
        const label = copy(revealed ? 'hideEarlier' : 'showEarlier')
        if (button.textContent !== label) button.textContent = label
        setAttributeIfChanged(button, 'aria-expanded', revealed ? 'true' : 'false')
        const ids = ensureEarlierIds(selection.earlier)
        setAttributeIfChanged(button, 'aria-controls', ids.join(' '))
      } else {
        removeButton()
      }
    } else {
      removeButton()
    }
    const needed = new Set<HTMLElement>()
    if (hasEarlier) {
      for (const index of selection.earlier) {
        const element = rows[index]?.element
        if (element !== undefined) needed.add(element)
      }
    }
    cleanupOwnedIds(needed)
    updateThinkingLabel()
  }

  function measure() {
    if (!active) return
    if (!running.isConnected || running.closest(CONVERSATION_SCROLL_SELECTOR) === null || running.closest(CHAT_FLOW_SELECTOR) === null) {
      phase = 'release'
      return
    }
    const column = running.closest(`[${CONVERSATION_SESSION_ATTRIBUTE}]`)
    const nextSession = column instanceof HTMLElement ? column.getAttribute(CONVERSATION_SESSION_ATTRIBUTE) : null
    if (nextSession === null || nextSession === '') {
      phase = 'release'
      return
    }
    if (nextSession !== sessionId) {
      sessionId = nextSession
      if (stopTarget !== null) {
        stopTarget()
        stopTarget = null
      }
      target = null
      turnNumber = null
      resetState()
    }
    const nextTarget = findChatTarget(ctx, sessionId)
    if (nextTarget !== target) {
      if (stopTarget !== null) {
        stopTarget()
        stopTarget = null
      }
      target = nextTarget
      if (target !== null) stopTarget = target.subscribe(onTargetChange)
      turnNumber = null
      resetState()
    }
    if (target === null) {
      status = undefined
      const holding = running.hasAttribute(CHAT_HOLDING_ATTRIBUTE)
      phase = progressPhase(undefined, holding, false)
      return
    }
    const snapshot = target.getSnapshot()
    const order = snapshot?.timeline?.turnOrder
    const latest = Array.isArray(order) && order.length > 0 ? order[order.length - 1] : undefined
    const nextTurn = typeof latest === 'number' ? latest : null
    if (nextTurn !== turnNumber) {
      turnNumber = nextTurn
      resetState()
    }
    if (turnNumber === null) {
      status = undefined
    } else {
      const turn = snapshot?.timeline?.turns?.get?.(turnNumber)
      status = typeof turn?.status === 'string' ? turn.status : undefined
    }

    if (!dirty && selection.current !== null) {
      const group = rows[selection.current]?.group
      if (group !== null && group !== undefined && !group.button.isConnected) dirty = true
    }
    let classified = false
    if (dirty) {
      if (turnNumber === null) {
        anchor = null
        rows = []
        selection = { earlier: [], current: null }
      } else {
        const scan = scanTurn(running, turnNumber)
        anchor = scan.anchor
        rows = scan.rows
        selection = scan.ok ? selectProgress(rows.map(info => info.row)) : { earlier: [], current: null }
      }
      classified = true
    }
    const completedControl = anchor !== null && anchor.isConnected && anchor.querySelector(TURN_PROCESS_SELECTOR) !== null
    phase = progressPhase(status, running.hasAttribute(CHAT_HOLDING_ATTRIBUTE), completedControl)
    if (phase === 'release') {
      dirty = true
      return
    }
    if (phase !== 'live' || !classified) return

    const nextKeys = new Set<string>()
    let revealNow = false
    for (const index of selection.earlier) {
      const info = rows[index]
      if (info === undefined) continue
      nextKeys.add(info.flowKey)
      if (!revealed && !previousEarlierKeys.has(info.flowKey) && info.row.kind === 'group' && info.row.expanded) revealNow = true
    }
    if (!revealed && selection.earlier.length > 0) {
      const elements: HTMLElement[] = []
      for (const index of selection.earlier) {
        const info = rows[index]
        if (info !== undefined && info.element.isConnected) elements.push(info.element)
      }
      if (protectedByReader(elements)) revealNow = true
    }
    if (revealNow) revealed = true
    previousEarlierKeys = nextKeys
  }

  function reveal() {
    if (!active || phase !== 'live' || revealed) return
    revealed = true
    applySync()
  }

  function dispose() {
    if (disposed) return
    disposed = true
    active = false
    if (stopTarget !== null) {
      stopTarget()
      stopTarget = null
    }
    if (stopMutations !== null) stopMutations()
    clearDom()
    rows = []
    selection = { earlier: [], current: null }
    previousEarlierKeys = new Set()
    revealed = false
    anchor = null
  }

  return {
    measure,
    sync() { if (active) applySync() },
    reveal,
    dispose,
  }
}
