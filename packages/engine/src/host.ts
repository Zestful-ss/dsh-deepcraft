import { COMPOSER_CARD_SELECTOR, COMPOSER_INPUT_SELECTOR, COMPOSER_SELECTOR, COMPOSER_STACK_SELECTOR, CONVERSATION_SCROLL_SELECTOR, CONVERSATION_SESSION_ATTRIBUTE, CONVERSATION_SESSION_SELECTOR, FOOT_AREA_SELECTOR, MENU_ROLE_SELECTOR, PHASE_ATTRIBUTE, SIDEBAR_ROOT_SELECTOR, WORKSPACE_LIST_AREA_SELECTOR, WORKSPACE_SECTION_LABEL_SELECTOR, WORKSPACE_TREE_ROW_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { MODEL_SLOT_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import type { HostAccountService, HostAssistantStep, HostChatSnapshot, HostChatTarget, HostConfigForm, HostConfigFormsService, HostContextMenusService, HostConversationService, HostLocaleService, HostModelCatalogSnapshot, HostModelDirectoriesService, HostModelDirectory, HostServiceLookup, HostOutlineTurn, HostRunningCall, HostSession, HostSessionsService, HostSessionStatusSnapshot, HostShortcutsService, HostSlotOptions, HostSlotsService, HostSnapshotSource, HostTurn, HostUiConversationService, HostUiSessionService, HostWorkspacesService } from '@dsh-deepcraft/contracts/services'
import { observeMatches, subscribeMutations } from './bus'
import type { MatchList } from './bus'
import { closestFrom } from './dom'

/**
 * The host's client context (cordis), handed to `apply` and to every feature.
 * Services come by name; their shapes are the host's own and stay untyped
 * here until the contract module types them (D3).
 */
export interface HostContext {
  /** The loader's fiber; its boot entry id names this plugin's settings namespace (D75). */
  readonly fiber?: { entry?: { id?: unknown } }
  /** A service by name, or undefined when the host carries none (D12). */
  get(name: string): HostValue
  /** Listen to a context event (`connection/reset`); the function it returns stops listening. */
  on?(name: string, listener: () => void): () => void
  /** Run `effect` now; the function it returns runs when the context is disposed. */
  effect(effect: () => () => void, label?: string): void
  /** Run `callback` in a scope once every named service exists; a host without it has no late services. */
  inject?(names: string[], callback: (scope: HostContext) => void): HostFiber
}

/**
 * A value read off a host service or snapshot: a session, a catalog group, a
 * chat node. Its shape is the host's own; the contract module types the ones
 * the skin reads by name (D3, `contracts/services.ts`).
 */
export type HostValue = any

/** A host locale namespace's translate seat (`locale.bind(namespace)`): a key and its parameters to text. */
export type { HostText } from '@dsh-deepcraft/contracts/services'

/** The scope `inject` opened: disposing it runs the effects registered in it. */
export interface HostFiber {
  dispose(): void
}

/**
 * Whether `element` is still the document's first match: it is connected, it
 * matches itself, and no earlier sibling subtree holds a match. The sibling
 * walk is short for these seats (a header, a card, a footer), which the host
 * mounts once and replaces whole.
 */
function stillFirstMatch(element: Element, selector: string) {
  if (!element.isConnected || !element.matches(selector)) return false
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    for (let earlier = node.previousElementSibling; earlier !== null; earlier = earlier.previousElementSibling) {
      if (earlier.matches(selector) || earlier.querySelector(selector) !== null) return false
    }
  }
  return true
}

/**
 * The first match of `selector`, resolved once and kept while it stays the
 * first match (D40): a pass re-reads it, and the document is queried again only
 * when the host replaced the element or mounted one before it. The answer is
 * the one a query gives — an earlier match invalidates the kept element.
 *
 * An answer of "nothing matched" is kept for the rest of the batch too. The
 * query walks the whole document, and the seats asked for here are absent on
 * most of the pages a pass runs over — the hero root on a conversation page,
 * the settings nav list away from the dialog — so a query re-issued per pass
 * paid a document walk for an answer that only the host's own mounting can
 * change. A kept match needs no invalidation: the read itself re-checks it
 * against every earlier sibling subtree (stillFirstMatch). Only the negative
 * answer can go stale, and only on an addition, so the invalidating
 * subscription is taken lazily with the first query and released with the
 * finder — a module-level subscription would pin its whole generation to the
 * bus past a hot reload, and it never pays to watch a page for a seat nobody
 * has asked about.
 *
 * Exported for the seats one feature alone reads (a header, a slot, a meter):
 * the mechanism lives once, the selector stays with its reader.
 */
export function cacheFirstMatch<T extends Element>(selector: string): (() => T | null) & { release(): void } {
  let kept: T | null = null
  let answered = false
  let stop: (() => void) | null = null
  const watch = () => {
    if (stop !== null) return
    stop = subscribeMutations(document.body, { subtree: true, childList: true }, (records) => {
      // Removals cannot create a match, and a kept answer re-validates on the
      // read itself: only an addition that is or carries a match can make a
      // kept "no match" stale. Streaming adds text and small elements in the
      // conversation column none of these selectors reach, so the cache outlives
      // a stream batch instead of being re-queried on the frame after it.
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue
          if (!node.matches(selector) && node.querySelector(selector) === null) continue
          kept = null
          answered = false
          return
        }
      }
    })
  }
  const find = () => {
    watch()
    if (kept !== null && stillFirstMatch(kept, selector)) return kept
    if (kept === null && answered) return null
    kept = document.querySelector<T>(selector)
    answered = true
    return kept
  }
  find.release = () => {
    stop?.()
    stop = null
    kept = null
    answered = false
  }
  return find
}

function cacheFirst<T extends Element>(selector: string) {
  return cacheFirstMatch<T>(selector)
}

/** The first composer's model slot, cached while the host keeps it mounted. */
const firstModelSlot = cacheFirst<HTMLElement>(MODEL_SLOT_SELECTOR)

/** The active model slot: inert copies cannot provide a host control. */
export function findModelSlot() {
  const slot = firstModelSlot()
  if (slot === null || slot.closest('[inert]') === null) return slot
  for (const candidate of document.querySelectorAll<HTMLElement>(MODEL_SLOT_SELECTOR)) {
    if (candidate.closest('[inert]') === null) return candidate
  }
  return null
}

/**
 * The host's hero-phase conversation root: the page before a session is chosen.
 * The composer reads it once per pass, and the home page's own features mount
 * against the same element.
 */
export const findHeroRoot = cacheFirst<HTMLElement>(`[${PHASE_ATTRIBUTE}="hero"]`)

/** The sidebar footer, where the account row and the plugin footer entries live. */
export const findFootArea = cacheFirst<HTMLElement>(FOOT_AREA_SELECTOR)

/**
 * The sidebar's own column. The skin's sidebar-side nodes live inside it, so a
 * sweep for its own strays is scoped here instead of the whole document; the
 * host mounts this column once and replaces it whole.
 */
export const findSidebarRoot = cacheFirst<HTMLElement>(SIDEBAR_ROOT_SELECTOR)

/** The workspace section's label and its tree, as one reader keeps them. */
export interface HostWorkspaceRegion {
  /** The heading whose section keeps a list area, or null while the sidebar is a rail. */
  findLabel(): HTMLElement | null
  /** The list area holding `label`'s tree, or null while the section has no rows. */
  findTree(label: Element): HTMLElement | null
  /** Drop the bus subscription the reader took. */
  release(): void
}

/**
 * Follow the workspace section's label through the observation bus (D40): the
 * section is the label's header's parent, recognised by the list area holding
 * tree rows inside it, so a section without one is not this seat. The answer is
 * kept while it stands, and the document is walked once by the bus rather than
 * per pass. Both readers — the two-state view and the pinned aggregate — take
 * the same region, and each releases its own subscription.
 */
export function watchWorkspaceRegion(): HostWorkspaceRegion {
  let kept: HTMLElement | null = null
  let watch: MatchList<HTMLElement> | null = null
  function sectionRoot(label: Element) {
    const header = label.parentElement
    return header === null ? null : header.parentElement
  }
  function sectionOf(label: Element) {
    const root = sectionRoot(label)
    if (root === null) return null
    return root.querySelector(WORKSPACE_LIST_AREA_SELECTOR) === null ? null : root
  }
  return {
    findLabel() {
      if (kept !== null && kept.isConnected && sectionOf(kept) !== null) return kept
      watch ??= observeMatches<HTMLElement>(WORKSPACE_SECTION_LABEL_SELECTOR)
      const labels = watch.all()
      for (let i = 0; i < labels.length; i++) {
        if (sectionOf(labels[i]) === null) continue
        kept = labels[i]
        return labels[i]
      }
      kept = null
      return null
    },
    findTree(label) {
      let region: Element | null = label.parentElement
      while (region !== null && region !== document.body) {
        const tree = region.querySelector(WORKSPACE_LIST_AREA_SELECTOR)
        if (tree !== null && tree.querySelector(WORKSPACE_TREE_ROW_SELECTOR) !== null) return tree as HTMLElement
        region = region.parentElement
      }
      return null
    },
    release() {
      watch?.release()
      watch = null
      kept = null
    },
  }
}

/**
 * The open host menu card: the host portals its menus to `<body>`, and every
 * card the skin builds itself carries a `dsh-deepcraft-` class (D3). The account
 * row and the hero menu ask this same question on every pass, so it is read
 * once here and kept until the page's structure changes — a menu opening or
 * closing is a node arriving or leaving (D40).
 */
export const findHostMenu = cacheFirst<HTMLElement>(`${MENU_ROLE_SELECTOR}:not([class*="dsh-deepcraft-"])`)
/** The host's composer card: every reader goes through these, so the selector lives once. */
const COMPOSER_CARD = COMPOSER_CARD_SELECTOR

export const findComposerCard = cacheFirst<HTMLElement>(COMPOSER_CARD)

/** The composer card `node` sits in, or null. */
export function closestComposerCard(node: EventTarget | null | undefined) {
  return closestFrom(node, COMPOSER_CARD)
}
/**
 * The composer seat around `scope`: a pointer or key inside it is the reader
 * typing, which the scroll owner reads as intent that is not a scroll (D40).
 */
export function findComposerSeat(scope: ParentNode = document) {
  return scope.querySelector<HTMLElement>(COMPOSER_SELECTOR)
}

/** The session scroller: the element the host hangs its own follow off (D40). */
export const findConversationScroller = cacheFirst<HTMLElement>(CONVERSATION_SCROLL_SELECTOR)

/** The shown conversation: the element carrying its session id, and the id itself. */
const CONVERSATION_SESSION_ATTR = CONVERSATION_SESSION_ATTRIBUTE
const CONVERSATION_SESSION = `[${CONVERSATION_SESSION_ATTR}]`

/**
 * The shown conversation, kept while it stays the document's first match: a
 * session switch mounts the next one, and an earlier match invalidates the
 * kept element as a fresh query would answer with it.
 */
export const findConversationSession = cacheFirst<HTMLElement>(CONVERSATION_SESSION_SELECTOR)

export function conversationSessionId(host: Element | null | undefined) {
  if (host === null || host === undefined) return null
  const id = host.getAttribute(CONVERSATION_SESSION_ATTR)
  return typeof id === 'string' ? id : null
}

/**
 * The host's composer stack (ui-conversation's `.composerStack`): the composer
 * card with the cards stacked above it, and on the new-session page the hero
 * around them.
 */
export const COMPOSER_STACK = COMPOSER_STACK_SELECTOR

/**
 * The selected session id. dsh 0.2 moved it off the list snapshot onto the
 * `uiSession` service; the legacy `list.current` is read as a fallback so
 * older hosts keep working.
 */
export function currentSessionId(ctx: HostContext, sessions: HostSessionsService): string | null | undefined {
  const uiSession = ctx.get('uiSession') as HostUiSessionService | undefined
  const value = uiSession?.current?.value
  if (typeof value?.key === 'string') return value.key
  return sessions.list.getSnapshot().current
}

/**
 * One session's chat target (ui-chat's `chat` target of uiConversation): the
 * loaded window's nodes, turns and turn navigation, as the host's own chat
 * view reads them. The host builds the target only for a subscriber or while
 * the shell shows that session's chat view, so a bare read on the trajectory
 * view sees nothing.
 */
export function findChatTarget(ctx: HostContext, sessionId: string): HostChatTarget | null {
  const conversation = ctx.get('uiConversation') as HostUiConversationService | undefined
  const sessions = ctx.get('sessions') as HostSessionsService | undefined
  if (!conversation || !sessions?.binding(sessionId)) return null
  return conversation.binding(sessionId).target('chat') ?? null
}

/**
 * What an open turn is doing, read off the host's chat snapshot: its newest
 * step's assistant output while that streams (`newest` is the kind of its
 * newest block, null before the first), else `{ kind: 'tools', call }` with the
 * call the host reports in flight — its block carries the tool's name and the
 * arguments it has received — else null: the turn waits on the model.
 */
export function readTurnActivity(snapshot: HostChatSnapshot, turn: HostTurn): TurnActivity | null {
  const step = turn.steps.length === 0 ? undefined : turn.steps[turn.steps.length - 1]
  const assistant = step === undefined ? undefined : step.data.get('assistant-step')
  if (assistant !== undefined && assistant.status === 'running') {
    const blocks = assistant.blocks
    return { kind: 'assistant', assistant, newest: blocks.length === 0 ? null : blocks[blocks.length - 1].kind }
  }
  // The host orders the calls in flight by where they stand in the turn, so the
  // last of this turn's is the one the model is on now.
  const calls = snapshot.legacy?.runningCalls ?? []
  let running: HostRunningCall | undefined
  for (let i = 0; i < calls.length; i++) {
    if (calls[i].turn === turn.turn) running = calls[i]
  }
  return running === undefined ? null : { kind: 'tools', call: running }
}

/** What an open turn is doing (readTurnActivity). */
export type TurnActivity = { kind: 'assistant', assistant: HostAssistantStep, newest: string | null } | { kind: 'tools', call: HostRunningCall }

/**
 * The host's client services, each read here once (D3).
 *
 * A feature asks for what it does with a service, not for the service's name:
 * the name, the shape it is read as, and the answer where the host carries none
 * live in this module, so a host that renames one is answered here. The ones
 * whose shape the contract does not type come back as `HostValue`, and the
 * reader keeps the check it had.
 */

/** The session list, and the binding each session's chat is read through. */
export function hostSessions(lookup: HostServiceLookup | null | undefined): HostSessionsService | null {
  const sessions = lookup?.get('sessions') as HostSessionsService | undefined
  return sessions ?? null
}

/** The shown session's own state: which session it is, and how its turn is going. */
export function hostUiSession(lookup: HostServiceLookup | null | undefined): HostUiSessionService | null {
  const uiSession = lookup?.get('uiSession') as HostUiSessionService | undefined
  return uiSession ?? null
}

/**
 * The live status map of every session (running, waiting, unread). dsh 0.2.3
 * moved it off `uiSession.sessionStatus` onto a service of its own registered
 * under the dotted name `uiSession.sessionStatus`. The standalone service is
 * read first: on a host that registers it, reading the legacy field off the
 * traceable `uiSession` is redirected to the dotted service's strict
 * resolution, which throws for a fiber without the inject declaration. The
 * `in` check does not go through that redirect, so the legacy read only
 * happens where the field genuinely exists.
 */
export function hostSessionStatus(lookup: HostServiceLookup | null | undefined): HostSnapshotSource<HostSessionStatusSnapshot> | null {
  const standalone = lookup?.get('uiSession.sessionStatus') as HostSnapshotSource<HostSessionStatusSnapshot> | undefined
  if (standalone !== undefined) return standalone
  const uiSession = hostUiSession(lookup)
  if (uiSession !== null && 'sessionStatus' in uiSession) return uiSession.sessionStatus ?? null
  return null
}

/** One session's model directory: the catalog, its load and the pick. */
function hostModelDirectories(lookup: HostServiceLookup | null | undefined): HostModelDirectoriesService | null {
  const directories = lookup?.get('modelDirectories') as HostModelDirectoriesService | undefined
  return directories ?? null
}

/**
 * One session's model directory: the instance carrying the catalog load and the
 * pick, whose reactive state hangs off its `.store`.
 *
 * The host refuses a session id whose scope has not materialized yet, so a
 * miss is answered as "no directory this time" and the next pass asks again.
 */
export function sessionModelDirectory(lookup: HostServiceLookup | null | undefined, sessionId: string): HostModelDirectory | null {
  const directories = hostModelDirectories(lookup)
  if (typeof directories?.directoryFor !== 'function') return null
  try {
    return directories.directoryFor(sessionId) ?? null
  } catch {
    return null
  }
}

/** One session's model catalog as its own directory holds it, or null before it has one. */
export function sessionModelCatalog(lookup: HostServiceLookup | null | undefined, sessionId: string): HostModelCatalogSnapshot | null {
  const directory = sessionModelDirectory(lookup, sessionId)
  if (directory === null || typeof directory.store?.getSnapshot !== 'function') return null
  return directory.store.getSnapshot() ?? null
}

/** The shell's language, and the namespaces it translates. */
export function hostLocale(lookup: HostServiceLookup | null | undefined): HostLocaleService | null {
  const locale = lookup?.get('locale') as HostLocaleService | undefined
  return locale ?? null
}

/** The slot registry, read from the scope that injected it (D75). */
export function hostSlots(lookup: HostServiceLookup): HostSlotsService | null {
  const slots = lookup.get('slots') as HostSlotsService | undefined
  return slots ?? null
}

/**
 * Register one component into a host slot, once the slot service exists.
 *
 * The registration waits for `slots` and drops with the scope that declared it,
 * so a generation relink leaves no entry behind. A host that carries no slots
 * service — or a page whose slot never arrives — simply registers nothing; the
 * feature then shows nothing in that seat rather than failing.
 *
 * The fiber handed back belongs to the inline registration, not to the
 * feature that asked for it: a feature that comes down while the page stays
 * (a yield to another plugin, a switch turned off) must dispose it, or its
 * control outlives the feature on a page the skin no longer owns (D81).
 *
 * @param ctx - the feature's host context.
 * @param label - what the host's log calls this registration.
 * @param slot - the slot's name, as the host declares it.
 * @param options - the entry's own declaration inside the slot.
 * @param component - what the slot renders.
 * @returns the registration's fiber, or null when the host carries no slots service.
 */
export function registerSlotEntry(
  ctx: HostContext,
  label: string,
  slot: string,
  options: HostSlotOptions,
  component: unknown,
): HostFiber | null {
  if (typeof ctx.inject !== 'function') return null
  return ctx.inject(['slots'], (scope) => {
    const slots = hostSlots(scope)
    if (slots === null || typeof slots.inject !== 'function') return
    scope.effect(() => slots.inject(slot, () => slots.register(options, component)), label)
  })
}

/** The workspace list, archived and live. */
export function hostWorkspaces(lookup: HostServiceLookup | null | undefined): HostWorkspacesService | null {
  const workspaces = lookup?.get('workspaces') as HostWorkspacesService | undefined
  return workspaces ?? null
}

/** The shell's workspace actions: open a session, start one. */
export function hostUiWorkspace(lookup: HostServiceLookup | null | undefined): HostValue {
  return lookup?.get('uiWorkspace')
}

/** The host's shared session and workspace menu: the one the row menus open. */
export function hostContextMenus(lookup: HostServiceLookup | null | undefined): HostContextMenusService | null {
  const menus = lookup?.get('contextMenus') as HostContextMenusService | undefined
  return menus ?? null
}

/** The host's settings-form service (`configForms`, D75); null where the host serves no namespaces to the browser. */
export function hostConfigForms(lookup: HostServiceLookup | null | undefined): HostConfigFormsService | null {
  const forms = lookup?.get('configForms') as HostConfigFormsService | undefined
  return typeof forms?.get === 'function' ? forms : null
}

/** The host chat namespace's form (`ui-chat`, D90); null while the host serves none. */
export function hostChatForm(ctx: HostServiceLookup | null): HostConfigForm | null {
  return hostConfigForms(ctx)?.get('ui-chat') ?? null
}

/**
 * Follow the host chat namespace's form (D90): the service may mount after
 * this plugin, and a remounted service carries a new form. The callback hears
 * the form when it attaches and on every snapshot change; a host without
 * `inject` reads whatever service already stands, once.
 *
 * @param ctx - the caller's host context.
 * @param changed - receives the current form, or null once it goes away.
 * @returns stops following and releases the scope the service wait opened.
 */
export function watchChatForm(ctx: HostContext, changed: (form: HostConfigForm | null) => void): () => void {
  let active = true
  let fiber: HostFiber | null = null
  let attached: HostConfigForm | null = null
  let stopForm: (() => void) | null = null
  let delivered = false

  function detach() {
    if (stopForm !== null) {
      stopForm()
      stopForm = null
    }
    attached = null
  }

  function attach(next: HostConfigForm | null) {
    if (!active) return
    if (delivered && next === attached) return
    detach()
    attached = next
    delivered = true
    const subscribe = next?.subscribe
    if (next !== null && typeof subscribe === 'function') {
      const form = next
      stopForm = subscribe.call(form, () => { if (active) changed(form) })
    }
    changed(next)
  }

  function readFrom(lookup: HostContext) {
    if (!active) return
    attach(hostChatForm(lookup))
  }

  if (typeof ctx.inject === 'function') {
    fiber = ctx.inject(['configForms'], (scope) => {
      if (!active) return
      readFrom(scope)
      scope.effect(() => () => {
        if (!active) return
        detach()
        delivered = true
        changed(null)
      }, 'dsh-deepcraft: chat form')
    })
  } else {
    readFrom(ctx)
  }

  return () => {
    if (!active) return
    active = false
    detach()
    const held = fiber
    fiber = null
    if (held !== null) held.dispose()
  }
}
