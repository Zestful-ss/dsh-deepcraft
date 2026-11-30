import { ISLAND_PETS } from '@dsh-deepcraft/contracts/pets'
import type { IslandPetId } from '@dsh-deepcraft/contracts/pets'
import { buildElement, setAttributeIfChanged, writeTextInPlace } from '@dsh-deepcraft/engine/dom'
import { featureCopy } from '../../core/i18n'
import { createIslandMascot } from './island'
import COPY from './mascot.copy.json'
import type { Prefs } from '../../constants'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './mascot.manifest'

/**
 * The second island pet and the corner ornaments: a companion standing beside
 * the reader's chat pet (D80), and a small fixed shelf holding a cactus, a lamp
 * and a focus hourglass.
 *
 * The companion is a full island player, not a still image: it follows the
 * same session signals as the chat pet and plays the same states, while
 * companions.css mirrors it and offsets its animation one beat. The two greet
 * each other on a quiet timer; the greet is one attribute on the anchor they
 * share, so neither player owns a second clock of its own.
 *
 * The ornaments are direct DOM furniture rather than host controls: they hold
 * their own timers and are removed whole when a preference takes them away.
 * Their pigments are fixed in companions.css, the way a pixel toy keeps its
 * own paint on every palette.
 */

/** The greeting returns on this quiet beat; the attribute stays for one visible beat. */
const GREET_EVERY_MS = 20000
const GREET_SHOW_MS = 1200
/** The focus hourglass: a 25-minute count, painted once a second while it runs. */
const FOCUS_MINUTES = 25
const FOCUS_MS = FOCUS_MINUTES * 60 * 1000
const FOCUS_TICK_MS = 1000
/** How long the finished hourglass stays visibly flashed. */
const FOCUS_FLASH_MS = 900

const GREET_ATTR = 'data-dsh-deepcraft-island-greet'
const ORNAMENTS_ATTR = 'data-dsh-deepcraft-ornaments'
const LAMP_LIT_ATTR = 'data-dsh-deepcraft-ornament-lit'
const HOURGLASS_FLASH_ATTR = 'data-dsh-deepcraft-ornament-flash'

/** Pair `cindy` with `blackcat`; an installed package gets the black cat and another island character gets `cindy`. */
function companionFor(chatPet: string): IslandPetId {
  if (chatPet === 'blackcat') return 'cindy'
  if (chatPet === 'cindy' || !(ISLAND_PETS as readonly string[]).includes(chatPet)) return 'blackcat'
  return 'cindy'
}

/**
 * The companion and the ornaments of one install.
 *
 * @param ctx - host context for the companion player's signals.
 * @param ui - shared handle table.
 * @returns `{ sync, onActivity, dispose }`: `sync` follows the preferences,
 *     `onActivity` wakes the companion with the chat pet, `dispose` takes
 *     every node and timer away.
 */
export function createCompanions(ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  let companion: ReturnType<typeof createIslandMascot> | null = null
  let companionId: IslandPetId | null = null
  let greetTimer: number | null = null
  let greetClearTimer: number | null = null
  let greetAnchor: Element | null = null

  let ornaments: HTMLElement | null = null
  let lamp: HTMLButtonElement | null = null
  let hourglass: HTMLButtonElement | null = null
  let timerLabel: HTMLElement | null = null
  let lampLit = true
  let focusRunning = false
  let focusEnd = 0
  let focusRemaining = FOCUS_MS
  let focusTicker: number | null = null
  let flashTimer: number | null = null

  /* ---------- the second pet ---------- */

  /** Mark the anchor both pets stand on; the stylesheet turns it into one opposite lean each. */
  function markGreet() {
    const anchor = companion?.anchor() ?? null
    if (anchor !== greetAnchor) {
      greetAnchor?.removeAttribute(GREET_ATTR)
      greetAnchor = anchor
    }
    if (anchor === null) return
    anchor.setAttribute(GREET_ATTR, '')
    if (greetClearTimer !== null) window.clearTimeout(greetClearTimer)
    greetClearTimer = window.setTimeout(() => {
      anchor.removeAttribute(GREET_ATTR)
      greetClearTimer = null
    }, GREET_SHOW_MS)
  }

  function startGreet() {
    if (greetTimer !== null) return
    greetTimer = window.setInterval(markGreet, GREET_EVERY_MS)
  }

  function stopGreet() {
    if (greetTimer !== null) {
      window.clearInterval(greetTimer)
      greetTimer = null
    }
    if (greetClearTimer !== null) {
      window.clearTimeout(greetClearTimer)
      greetClearTimer = null
    }
    greetAnchor?.removeAttribute(GREET_ATTR)
    greetAnchor = null
  }

  function removeCompanion() {
    if (companion !== null) {
      companion.dispose()
      companion = null
      companionId = null
    }
    stopGreet()
  }

  /** Stand the right companion beside the chat pet, or leave the one already standing. */
  function syncCompanion(conversation: boolean, chatPet: string) {
    const id = companionFor(chatPet)
    if (companion !== null && companionId === id) {
      companion.sync(conversation)
      return
    }
    removeCompanion()
    companion = createIslandMascot(ctx, ui, id, { variant: 'companion', silent: true })
    companionId = id
    companion.sync(conversation)
    startGreet()
  }

  /* ---------- the corner ornaments ---------- */

  function lampLabel(lit: boolean) {
    return `${featureCopy(COPY, 'ornamentLamp')} · ${featureCopy(COPY, lit ? 'ornamentLampOn' : 'ornamentLampOff')}`
  }

  function toggleLamp() {
    lampLit = !lampLit
    if (lamp === null) return
    lamp.toggleAttribute(LAMP_LIT_ATTR, lampLit)
    lamp.setAttribute('aria-pressed', lampLit ? 'true' : 'false')
    lamp.setAttribute('aria-label', lampLabel(lampLit))
  }

  function paintFocus() {
    if (timerLabel === null) return
    const left = focusRunning ? Math.max(0, focusEnd - Date.now()) : focusRemaining
    writeTextInPlace(timerLabel, featureCopy(COPY, 'ornamentFocusMinutes', { minutes: Math.ceil(left / 60000) }))
    if (hourglass !== null) setAttributeIfChanged(hourglass, 'aria-label', featureCopy(COPY, focusRunning ? 'ornamentFocusPause' : 'ornamentFocusStart'))
  }

  function stopFocusTicker() {
    if (focusTicker !== null) {
      window.clearInterval(focusTicker)
      focusTicker = null
    }
  }

  function finishFocus() {
    focusRunning = false
    stopFocusTicker()
    focusRemaining = FOCUS_MS
    if (hourglass !== null) {
      hourglass.setAttribute('aria-pressed', 'false')
      hourglass.setAttribute(HOURGLASS_FLASH_ATTR, '')
    }
    if (timerLabel !== null) writeTextInPlace(timerLabel, featureCopy(COPY, 'ornamentFocusDone'))
    flashTimer = window.setTimeout(() => {
      flashTimer = null
      hourglass?.removeAttribute(HOURGLASS_FLASH_ATTR)
      paintFocus()
    }, FOCUS_FLASH_MS)
  }

  function tickFocus() {
    if (!focusRunning) return
    if (Date.now() >= focusEnd) {
      finishFocus()
      return
    }
    paintFocus()
  }

  function startFocus() {
    if (flashTimer !== null) {
      window.clearTimeout(flashTimer)
      flashTimer = null
      hourglass?.removeAttribute(HOURGLASS_FLASH_ATTR)
    }
    if (focusRemaining <= 0) focusRemaining = FOCUS_MS
    focusEnd = Date.now() + focusRemaining
    focusRunning = true
    hourglass?.setAttribute('aria-pressed', 'true')
    paintFocus()
    focusTicker = window.setInterval(tickFocus, FOCUS_TICK_MS)
  }

  function pauseFocus() {
    const left = Math.max(0, focusEnd - Date.now())
    if (left === 0) {
      finishFocus()
      return
    }
    focusRemaining = left
    focusRunning = false
    stopFocusTicker()
    hourglass?.setAttribute('aria-pressed', 'false')
    paintFocus()
  }

  function toggleFocus() {
    if (focusRunning) pauseFocus()
    else startFocus()
  }

  function buildOrnaments() {
    if (ornaments !== null && ornaments.isConnected) return
    if (ornaments !== null) removeOrnaments()
    const root = buildElement('div', 'dsh-deepcraft-ornaments')
    root.setAttribute(ORNAMENTS_ATTR, '')
    root.setAttribute('role', 'group')
    root.setAttribute('aria-label', featureCopy(COPY, 'ornamentsTitle'))

    const cactus = buildElement('div', 'dsh-deepcraft-ornament dsh-deepcraft-ornament-cactus')
    cactus.setAttribute('aria-hidden', 'true')
    for (const part of ['pot', 'stem', 'arm-left', 'arm-right']) cactus.appendChild(buildElement('span', `dsh-deepcraft-ornament-cactus-${part}`))
    root.appendChild(cactus)

    lamp = buildElement('button', 'dsh-deepcraft-ornament dsh-deepcraft-ornament-lamp')
    lamp.type = 'button'
    lamp.setAttribute(LAMP_LIT_ATTR, '')
    lamp.setAttribute('aria-pressed', 'true')
    lamp.setAttribute('aria-label', lampLabel(true))
    for (const part of ['glow', 'shade', 'neck', 'base']) lamp.appendChild(buildElement('span', `dsh-deepcraft-ornament-lamp-${part}`))
    lamp.addEventListener('click', toggleLamp)
    root.appendChild(lamp)

    hourglass = buildElement('button', 'dsh-deepcraft-ornament dsh-deepcraft-ornament-hourglass')
    hourglass.type = 'button'
    hourglass.setAttribute('aria-pressed', 'false')
    hourglass.setAttribute('aria-label', featureCopy(COPY, 'ornamentFocusStart'))
    for (const part of ['frame-top', 'glass', 'sand-top', 'sand-bottom', 'frame-bottom']) hourglass.appendChild(buildElement('span', `dsh-deepcraft-ornament-hourglass-${part}`))
    hourglass.addEventListener('click', toggleFocus)
    root.appendChild(hourglass)

    timerLabel = buildElement('span', 'dsh-deepcraft-ornament-timer')
    timerLabel.setAttribute('aria-live', 'polite')
    writeTextInPlace(timerLabel, featureCopy(COPY, 'ornamentFocusMinutes', { minutes: FOCUS_MINUTES }))
    root.appendChild(timerLabel)

    document.body.appendChild(root)
    ornaments = root
  }

  function removeOrnaments() {
    stopFocusTicker()
    if (flashTimer !== null) {
      window.clearTimeout(flashTimer)
      flashTimer = null
    }
    ornaments?.remove()
    ornaments = null
    lamp = null
    hourglass = null
    timerLabel = null
    lampLit = true
    focusRunning = false
    focusEnd = 0
    focusRemaining = FOCUS_MS
  }

  /* ---------- the pass ---------- */

  /** Follow the two switches: a companion and its ornaments, each taken away on its own. */
  function sync(conversation: boolean, prefs: Prefs) {
    if (!prefs.companions) {
      removeCompanion()
      removeOrnaments()
      return
    }
    syncCompanion(conversation, prefs.chatPet)
    if (prefs.ornaments) buildOrnaments()
    else removeOrnaments()
  }

  function onActivity() {
    companion?.onActivity()
  }

  function dispose() {
    removeCompanion()
    removeOrnaments()
  }

  return { sync, onActivity, dispose }
}
