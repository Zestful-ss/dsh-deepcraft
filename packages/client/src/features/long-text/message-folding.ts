/**
 * The long-text folding of sent user messages (D89): a user or steering flow
 * node's text bubble is capped at a viewport-relative height with a fade at
 * its tail, behind one expand/collapse button. The host's transcript is read
 * and the cap is written on the bubble alone: no scrolling, no row moves, no
 * text rewrites.
 */
import { CHAT_FLOW_KEY_ATTRIBUTE, CHAT_FLOW_KIND_ATTRIBUTE, CONVERSATION_SESSION_ATTRIBUTE, USER_MESSAGE_BUBBLE_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { observeMatches, subscribeMutations } from '@dsh-deepcraft/engine/bus'
import { findConversationScroller } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './long-text.manifest'
import { copy } from './copy'

/** The attribute the fold state is written under; the stylesheet reads it. */
const FOLDED_ATTRIBUTE = 'data-dsh-deepcraft-message-folded'
/** The custom property the measured cap is written into, in pixels. */
const FOLD_HEIGHT_PROPERTY = '--dsh-deepcraft-message-fold-height'
/** The toggle's class; the stylesheet reads it. */
const TOGGLE_CLASS = 'dsh-deepcraft-message-fold-toggle'
/** The flow kinds whose text bubble may fold. */
const FOLDABLE_KINDS = new Set(['user', 'steering'])
/** The shortest character count a fold ever hides behind the cap. */
const FOLD_MIN_CHARACTERS = 800
/** Slack past the cap before a fold is worth it: the cap hides more than its fade tail. */
const FOLD_SLACK_PX = 24
/** How many manual expansions the page remembers, oldest dropped first. */
const EXPANSION_LIMIT = 50
/** The id prefix of the bubbles this feature names, so teardown can tell its own from the host's. */
const OWNED_ID_PREFIX = 'dsh-deepcraft-message-fold-'

/**
 * The height a long message is capped at, from the viewport it is read in
 * (D89): a third of the window, inside a floor and a ceiling so a short
 * window still shows a paragraph and a tall one caps near two screens' worth
 * of reading.
 */
export function messageFoldLimit(viewportHeight: number): number {
  return Math.max(180, Math.min(280, Math.round(viewportHeight * 0.32)))
}

/** Whether a message of this size folds (D89): long in characters and tall past the cap. */
export function shouldFoldMessage(characters: number, naturalHeight: number, limit: number): boolean {
  return characters >= FOLD_MIN_CHARACTERS && naturalHeight > limit + FOLD_SLACK_PX
}

/** One flow node's identity: the session its column belongs to, and its own key inside it. */
interface MessageIdentity {
  sessionId: string
  flowKey: string
}

/** One bubble under observation. */
interface Tracked {
  identity: MessageIdentity | null
  characters: number
  naturalHeight: number
  /** Set once the host writes the attribute back, so the feature's own write is not read as identity drift. */
  folded: boolean
  /** The id this feature gave the bubble, removed on teardown; null when the host's own id is used. */
  ownedId: string | null
  /** False while the element has no layout: hidden or not yet painted, measured again when it appears. */
  pending: boolean
}

/** The identity `bubble` belongs to, or null when the host's keys are missing or it is no text node of a user's. */
function identityOf(bubble: HTMLElement): MessageIdentity | null {
  const wrapper = bubble.closest(`[${CHAT_FLOW_KEY_ATTRIBUTE}]`)
  if (!(wrapper instanceof HTMLElement)) return null
  const kind = wrapper.getAttribute(CHAT_FLOW_KIND_ATTRIBUTE)
  if (kind === null || !FOLDABLE_KINDS.has(kind)) return null
  const flowKey = wrapper.getAttribute(CHAT_FLOW_KEY_ATTRIBUTE)
  if (flowKey === null || flowKey === '') return null
  const column = bubble.closest(`[${CONVERSATION_SESSION_ATTRIBUTE}]`)
  if (!(column instanceof HTMLElement)) return null
  const sessionId = column.getAttribute(CONVERSATION_SESSION_ATTRIBUTE)
  if (sessionId === null || sessionId === '') return null
  return { sessionId, flowKey }
}

/** The map key one expansion is remembered under: the separator is no character a session id or flow key carries. */
function expansionKey(identity: MessageIdentity) {
  return `${identity.sessionId}${identity.flowKey}`
}

export function installMessageFolding(ui: FeatureUi<typeof manifest>): () => void {
  /** The one guard on every scheduled callback: a teardown leaves nothing live behind it. */
  let active = true
  const matches = observeMatches<HTMLElement>(USER_MESSAGE_BUBBLE_SELECTOR)
  const tracked = new Map<HTMLElement, Tracked>()
  /** Manual expansions, oldest first for eviction; insertion order is the age order. */
  const expansions = new Map<string, true>()
  /** Elements whose identity needs resolving again. */
  const invalid = new Set<HTMLElement>()
  /** Whether every element needs measuring again (fonts, viewport, copy). */
  let measureAll = true
  /** What the feature decided this pass, consumed by the write phase. */
  interface Verdict {
    bubble: HTMLElement
    identity: MessageIdentity
    fold: boolean
    expanded: boolean
    capHeight: number
  }
  let verdicts: Verdict[] = []

  function rememberExpansion(identity: MessageIdentity) {
    const key = expansionKey(identity)
    expansions.delete(key)
    expansions.set(key, true)
    while (expansions.size > EXPANSION_LIMIT) {
      const oldest = expansions.keys().next().value
      if (oldest === undefined) break
      expansions.delete(oldest)
    }
  }

  function forgetExpansion(identity: MessageIdentity) {
    expansions.delete(expansionKey(identity))
  }

  function isExpanded(identity: MessageIdentity) {
    return expansions.has(expansionKey(identity))
  }

  function dropTracked(bubble: HTMLElement) {
    tracked.delete(bubble)
    invalid.delete(bubble)
  }

  /**
   * Invalidate the bubbles a record touches. An identity row (the flow key or
   * kind on the node wrapper, the session id on the column) re-resolves every
   * bubble it holds; a text or child-list change dirties only the bubble it
   * happened inside — a change elsewhere in the column is the matched-set
   * diff's own business.
   */
  function invalidateFor(record: MutationRecord) {
    if (record.type === 'attributes') {
      if (!(record.target instanceof HTMLElement)) return
      for (const bubble of tracked.keys()) {
        if (record.target.contains(bubble)) invalid.add(bubble)
      }
      return
    }
    for (const bubble of tracked.keys()) {
      if (record.target === bubble || bubble.contains(record.target)) invalid.add(bubble)
    }
  }

  /** The buttons this feature wrote, so a mutation batch of its own making marks nothing dirty. */
  function ownWrite(record: MutationRecord) {
    if (record.target instanceof HTMLElement && record.target.classList.contains(TOGGLE_CLASS)) return true
    for (const node of [...record.addedNodes, ...record.removedNodes]) {
      if (node instanceof HTMLElement && node.classList.contains(TOGGLE_CLASS)) return true
    }
    return false
  }

  // The column is re-mounted whole on a session switch, so the subscription is
  // re-armed off the live scroller rather than held on a stale element.
  let stopColumn: (() => void) | null = null
  let columnWatched: HTMLElement | null = null

  function armColumn() {
    const column = findConversationScroller()
    if (column === columnWatched) return
    if (stopColumn !== null) {
      stopColumn()
      stopColumn = null
    }
    columnWatched = column
    if (column === null) return
    stopColumn = subscribeMutations(column, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: [CHAT_FLOW_KEY_ATTRIBUTE, CHAT_FLOW_KIND_ATTRIBUTE, CONVERSATION_SESSION_ATTRIBUTE],
    }, (records) => {
      if (!active) return
      for (const record of records) {
        if (ownWrite(record)) continue
        invalidateFor(record)
      }
      ui.schedule?.()
    })
  }

  // The bubbles' boxes are watched by one observer for the feature's whole
  // life, elements joining and leaving it one at a time: a width change is a
  // layout change with no mutation to show for it, and re-subscribing the set
  // would hand every watched element's initial frame back as a size change on
  // each pass a row joins — an avalanche that multiplies with the transcript.
  const lastSizes = new Map<HTMLElement, { width: number, height: number, visible: boolean }>()
  const sizeObserver = new ResizeObserver((entries) => {
    if (!active) return
    for (const entry of entries) {
      const bubble = entry.target as HTMLElement
      const rect = entry.contentRect
      const visible = bubble.offsetParent !== null || rect.width !== 0 || rect.height !== 0
      const before = lastSizes.get(bubble)
      lastSizes.set(bubble, { width: rect.width, height: rect.height, visible })
      // An unchanged box changes nothing the fold measures; the same value is not written again.
      if (before !== undefined && before.width === rect.width && before.height === rect.height && before.visible === visible) continue
      resized.add(bubble)
    }
    if (resized.size > 0) ui.schedule?.()
  })
  /** Entries whose box changed since the last pass, for re-measuring. */
  const resized = new Set<HTMLElement>()
  const watchingSizes = new Set<HTMLElement>()

  function armSizes() {
    for (const bubble of [...watchingSizes]) {
      if (bubble.isConnected) continue
      sizeObserver.unobserve(bubble)
      watchingSizes.delete(bubble)
      lastSizes.delete(bubble)
    }
    for (const bubble of tracked.keys()) {
      if (!bubble.isConnected || watchingSizes.has(bubble)) continue
      watchingSizes.add(bubble)
      sizeObserver.observe(bubble)
    }
  }

  /** The fold threshold for this pass, read once so every bubble of one frame caps at the same height. */
  let foldLimit = messageFoldLimit(window.innerHeight)

  function measure() {
    armColumn()
    const limit = foldLimit
    verdicts = []
    const seen = new Set<HTMLElement>()
    for (const bubble of matches.all()) {
      if (!bubble.isConnected) continue
      seen.add(bubble)
      let entry = tracked.get(bubble)
      const firstRead = entry === undefined
      if (entry === undefined) {
        entry = { identity: null, characters: -1, naturalHeight: 0, folded: false, ownedId: null, pending: false }
        tracked.set(bubble, entry)
      }
      const staleIdentity = firstRead || invalid.has(bubble) || resized.has(bubble) || measureAll
      if (!staleIdentity && entry.identity !== null) {
        verdicts.push(verdictFor(bubble, entry, limit))
        continue
      }
      const identity = identityOf(bubble)
      const changed = identity?.sessionId !== entry.identity?.sessionId || identity?.flowKey !== entry.identity?.flowKey
      entry.identity = identity
      if (identity === null) {
        // Not a foldable node: no verdict, and the sync below strips whatever the feature wrote.
        verdicts.push({ bubble, identity: { sessionId: '', flowKey: '' }, fold: false, expanded: false, capHeight: 0 })
        continue
      }
      // Text and height are read only when the candidate set, the size or the identity asked for it.
      if (firstRead || changed || entry.characters === -1 || invalid.has(bubble) || resized.has(bubble) || measureAll) {
        entry.characters = (bubble.textContent ?? '').length
        entry.naturalHeight = bubble.scrollHeight
        entry.pending = bubble.scrollHeight === 0 && bubble.getClientRects().length === 0
      }
      verdicts.push(verdictFor(bubble, entry, limit))
    }
    // A bubble that left the document keeps no entry; its button is stripped in sync before it goes.
    for (const bubble of [...tracked.keys()]) {
      if (!seen.has(bubble) || !bubble.isConnected) {
        verdicts.push({ bubble, identity: { sessionId: '', flowKey: '' }, fold: false, expanded: false, capHeight: 0 })
        dropTracked(bubble)
      }
    }
    invalid.clear()
    resized.clear()
    measureAll = false
    armSizes()
  }

  function verdictFor(bubble: HTMLElement, entry: Tracked, limit: number): Verdict {
    const identity = entry.identity as MessageIdentity
    if (entry.pending) return { bubble, identity, fold: false, expanded: false, capHeight: 0 }
    const fold = shouldFoldMessage(entry.characters, entry.naturalHeight, limit)
    return { bubble, identity, fold, expanded: isExpanded(identity), capHeight: limit }
  }

  /** The identity each toggle's click reads, so a reused or rebound control is recreated when its message's key changes. */
  const toggleIdentities = new WeakMap<HTMLButtonElement, MessageIdentity>()
  /** Every toggle this feature has on the page: the teardown sweeps the set rather than walking the document. */
  const toggles = new Set<HTMLButtonElement>()

  function dropToggle(button: HTMLButtonElement) {
    toggles.delete(button)
    button.remove()
  }

  /** One bubble's toggle, created on first use; a control bound to another flow key is rebuilt for this one. */
  function ensureToggle(bubble: HTMLElement, identity: MessageIdentity): HTMLButtonElement {
    const wrapper = bubble.closest(`[${CHAT_FLOW_KEY_ATTRIBUTE}]`)
    const existing = wrapper?.querySelector<HTMLButtonElement>(`button.${TOGGLE_CLASS}`) ?? null
    if (existing !== null) {
      const bound = toggleIdentities.get(existing)
      if (bound !== undefined && bound.sessionId === identity.sessionId && bound.flowKey === identity.flowKey) return existing
      dropToggle(existing)
    }
    const button = document.createElement('button')
    button.type = 'button'
    button.className = TOGGLE_CLASS
    button.setAttribute('data-dsh-deepcraft-quiet', '')
    toggleIdentities.set(button, identity)
    toggles.add(button)
    button.addEventListener('click', () => {
      if (!active) return
      if (isExpanded(identity)) {
        forgetExpansion(identity)
      } else {
        rememberExpansion(identity)
      }
      ui.schedule?.()
    })
    bubble.insertAdjacentElement('afterend', button)
    return button
  }

  function sync() {
    for (const verdict of verdicts) {
      const { bubble, fold, expanded, capHeight, identity } = verdict
      if (!bubble.isConnected) {
        stripBubble(bubble)
        continue
      }
      const capped = fold && !expanded
      const entry = tracked.get(bubble)
      if (capped) {
        const written = `${capHeight}px`
        if (bubble.style.getPropertyValue(FOLD_HEIGHT_PROPERTY) !== written) bubble.style.setProperty(FOLD_HEIGHT_PROPERTY, written)
        if (!bubble.hasAttribute(FOLDED_ATTRIBUTE)) bubble.setAttribute(FOLDED_ATTRIBUTE, '')
        if (entry !== undefined) entry.folded = true
      } else {
        if (bubble.hasAttribute(FOLDED_ATTRIBUTE)) bubble.removeAttribute(FOLDED_ATTRIBUTE)
        if (bubble.style.getPropertyValue(FOLD_HEIGHT_PROPERTY) !== '') bubble.style.removeProperty(FOLD_HEIGHT_PROPERTY)
        if (entry !== undefined) entry.folded = false
      }
      // The toggle answers a foldable message: the cap is on, or it was taken off by hand.
      const wantsToggle = fold && identity.flowKey !== ''
      const wrapper = bubble.closest(`[${CHAT_FLOW_KEY_ATTRIBUTE}]`)
      const toggle = wrapper?.querySelector<HTMLButtonElement>(`button.${TOGGLE_CLASS}`) ?? null
      if (!wantsToggle) {
        if (toggle !== null) dropToggle(toggle)
        stripOwnedId(bubble, entry)
        continue
      }
      const button = ensureToggle(bubble, identity)
      const labelledBy = copy(expanded ? 'collapseMessage' : 'expandMessage')
      if (button.textContent !== labelledBy) button.textContent = labelledBy
      const pressed = expanded ? 'true' : 'false'
      if (button.getAttribute('aria-expanded') !== pressed) button.setAttribute('aria-expanded', pressed)
      // The host's own id is preferred; one this feature assigned is taken back on teardown.
      let controls = bubble.id
      if (controls === '') {
        const owned = entry?.ownedId ?? `${OWNED_ID_PREFIX}${identity.sessionId.replace(/[^\w-]/g, '')}-${identity.flowKey.replace(/[^\w-]/g, '')}`
        bubble.id = owned
        if (entry !== undefined) entry.ownedId = owned
        controls = owned
      }
      if (button.getAttribute('aria-controls') !== controls) button.setAttribute('aria-controls', controls)
    }
    verdicts = []
  }

  function stripOwnedId(bubble: HTMLElement, entry: Tracked | undefined) {
    if (entry?.ownedId !== null && entry?.ownedId !== undefined && bubble.id === entry.ownedId) {
      bubble.removeAttribute('id')
      entry.ownedId = null
    }
  }

  /** Take everything this feature wrote off one bubble; the toggle goes with the toggle-set sweep, which holds it whether or not the bubble is still connected. */
  function stripBubble(bubble: HTMLElement) {
    bubble.removeAttribute(FOLDED_ATTRIBUTE)
    bubble.style.removeProperty(FOLD_HEIGHT_PROPERTY)
    const entry = tracked.get(bubble)
    stripOwnedId(bubble, entry)
  }

  /** Remove every toggle this feature placed, whether or not its bubble is still connected. */
  function stripToggles() {
    for (const button of [...toggles]) dropToggle(button)
  }

  function onFontsDone() {
    measureAll = true
    ui.schedule?.()
  }

  // Font metrics decide the natural height, so a late face arrival re-measures once.
  document.fonts.addEventListener('loadingdone', onFontsDone)

  const handle = {
    measure,
    sync,
    reposition(reason: 'viewport' | 'composer') {
      if (reason !== 'viewport') return
      const next = messageFoldLimit(window.innerHeight)
      if (next === foldLimit) return
      foldLimit = next
      measureAll = true
    },
    onCopyChange() {
      measureAll = true
    },
  }
  ui.longTextFolding = handle
  // A mid-session install (the peer's mark leaving) has no page change of its
  // own to ride: without this request no pass ever measures the bubbles.
  ui.schedule?.()

  return () => {
    active = false
    document.fonts.removeEventListener('loadingdone', onFontsDone)
    if (stopColumn !== null) stopColumn()
    sizeObserver.disconnect()
    stopColumn = null
    for (const bubble of [...tracked.keys()]) stripBubble(bubble)
    stripToggles()
    tracked.clear()
    expansions.clear()
    invalid.clear()
    resized.clear()
    watchingSizes.clear()
    lastSizes.clear()
    verdicts = []
    matches.release()
    delete ui.longTextFolding
  }
}
