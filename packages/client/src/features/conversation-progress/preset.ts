/**
 * The Codex conversation preset (D90): the host's three chat presentation
 * options, when they count as applied, and the one atomic write that applies
 * them. The plugin's own switch is a second, independent write; the status
 * notices a panel shows are decided here from the real snapshot fields.
 */
import { readPrefs, savePrefs } from '../../core/prefs'
import type { HostConfigForm } from '@dsh-deepcraft/contracts/services'

/** The host's three presentation options the preset asks for. */
export const CHAT_PRESET = { transcriptView: 'standard', collapseTiming: 'completion', foldedReplies: 'final' } as const

export type ChatPresetField = keyof typeof CHAT_PRESET

/** What the preset control reports, by its copy key; null is no notice. */
export type PresetNoticeKind = 'refused' | 'partial' | 'saveFailed' | null

/** Whether the host form can take the atomic write, and why not. */
export type ChatFormReadiness = 'ready' | 'loading' | 'unavailable' | 'readOnly'

export interface PresetOutcome {
  accepted: boolean
  matches: boolean
  prefWanted: boolean
  prefSaved: boolean
  prefOn: boolean
}

const PRESET_FIELDS = Object.keys(CHAT_PRESET) as ChatPresetField[]

/** Whether the section carries the preset exactly: every field present and equal, unrelated fields kept. */
export function matchesPreset(value: unknown): boolean {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const section = value as Record<string, unknown>
  return PRESET_FIELDS.every(field => section[field] === CHAT_PRESET[field])
}

/**
 * Read the form's availability from its snapshot and write faces: the host
 * must be ready, writable, carry a numeric revision, and offer both the
 * atomic mutation and its subscription.
 */
export function chatFormReadiness(
  form: Pick<HostConfigForm, 'mutate' | 'subscribe'> | null | undefined,
  snapshot: { status?: string, value?: unknown, writable?: boolean, revision?: number } | null | undefined,
): ChatFormReadiness {
  if (form === null || form === undefined) return 'unavailable'
  if (snapshot === null || snapshot === undefined || snapshot.status === 'loading') return 'loading'
  if (snapshot.status !== 'ready') return 'unavailable'
  if (typeof form.mutate !== 'function' || typeof form.subscribe !== 'function') return 'unavailable'
  if (typeof snapshot.revision !== 'number' || !Number.isFinite(snapshot.revision)) return 'unavailable'
  if (snapshot.writable !== true) return 'readOnly'
  return 'ready'
}

/** The three ordered field operations of one atomic host write. */
export function chatPresetOps() {
  return PRESET_FIELDS.map(field => ({ op: 'set' as const, path: [field], value: CHAT_PRESET[field] }))
}

/**
 * Apply the preset to the host namespace in one atomic mutation: one revision
 * fence covers all three fields, unrelated fields stay untouched, and the
 * answer is true only when the host accepted and its re-read carries the
 * preset.
 */
export async function applyChatPreset(form: HostConfigForm): Promise<boolean> {
  const snapshot = form.getSnapshot()
  if (chatFormReadiness(form, snapshot) !== 'ready') return false
  const ops = chatPresetOps()
  const revision = snapshot.revision!
  const accepted = await form.mutate!(ops, revision)
  if (accepted !== true) return false
  const after = form.getSnapshot()
  return after?.status === 'ready' && matchesPreset(after.value)
}

/** The notice after applying the host preset and, when it was off, the plugin switch. */
export function presetWriteNotice(outcome: PresetOutcome): 'refused' | 'partial' | null {
  if (!outcome.accepted || !outcome.matches) return 'refused'
  if (outcome.prefWanted && !(outcome.prefSaved && outcome.prefOn)) return 'partial'
  return null
}

/** The notice after writing the plugin's own switch: a partial result only where the host preset saved. */
export function prefWriteNotice(
  wantedOn: boolean,
  saved: boolean,
  on: boolean,
  partial: boolean,
): 'partial' | 'saveFailed' | null {
  if (saved && on === wantedOn) return null
  return partial ? 'partial' : 'saveFailed'
}

/** What the two settings panels sharing one form see of an in-flight submission. */
export interface PresetSubmissionState {
  busy: boolean
  notice: PresetNoticeKind
}

const IDLE: PresetSubmissionState = Object.freeze({ busy: false, notice: null })

interface FormRecord {
  state: PresetSubmissionState
  listeners: Set<() => void>
}

/** One submission record per host form (WeakMap), with a shared fallback for a missing form. */
const records = new WeakMap<HostConfigForm, FormRecord>()
const fallback: FormRecord = { state: IDLE, listeners: new Set() }

function recordFor(form: HostConfigForm | null): FormRecord {
  if (form === null) return fallback
  const existing = records.get(form)
  if (existing !== undefined) return existing
  const record: FormRecord = { state: IDLE, listeners: new Set() }
  records.set(form, record)
  return record
}

function publish(record: FormRecord, state: PresetSubmissionState) {
  record.state = state
  for (const listener of [...record.listeners]) listener()
}

function beginSubmission(record: FormRecord): boolean {
  if (record.state.busy) return false
  publish(record, { busy: true, notice: null })
  return true
}

export function readPresetState(form: HostConfigForm | null): PresetSubmissionState {
  return recordFor(form).state
}

export function subscribePresetState(form: HostConfigForm | null, listener: () => void): () => void {
  const record = recordFor(form)
  record.listeners.add(listener)
  return () => { record.listeners.delete(listener) }
}

async function savePreference(on: boolean): Promise<{ saved: boolean, on: boolean }> {
  try {
    const result = await savePrefs({ conversationProgress: on })
    return { saved: result !== null, on: readPrefs().conversationProgress === true }
  } catch (error) {
    // A transport fault rejects the write: the panel reports the failure at its operation boundary (D12).
    console.warn('[dsh-deepcraft] the conversation progress preference did not land:', error)
    return { saved: false, on: readPrefs().conversationProgress === true }
  }
}

/**
 * Apply the host preset, then turn the plugin aggregation on when the host
 * accepted and the re-read still matches. A changed binding or an unloaded
 * plugin stops the later pref write after the host answer (D90).
 */
export async function applyConversationPreset(form: HostConfigForm, isCurrent: () => boolean): Promise<void> {
  const record = recordFor(form)
  if (!beginSubmission(record)) return
  let notice: PresetNoticeKind = null
  try {
    let accepted = false
    let matches = false
    if (chatFormReadiness(form, form.getSnapshot()) === 'ready') {
      try {
        accepted = await applyChatPreset(form)
        matches = accepted && matchesPreset(form.getSnapshot().value)
      } catch (error) {
        console.warn('[dsh-deepcraft] the chat preset write did not land:', error)
      }
    }
    if (!accepted || !matches) {
      notice = presetWriteNotice({ accepted, matches, prefWanted: false, prefSaved: false, prefOn: false })
      return
    }
    if (!isCurrent()) return
    const alreadyOn = readPrefs().conversationProgress === true
    if (alreadyOn) {
      notice = null
      return
    }
    const pref = await savePreference(true)
    notice = presetWriteNotice({ accepted, matches, prefWanted: true, prefSaved: pref.saved, prefOn: pref.on })
  } finally {
    publish(record, { busy: false, notice })
  }
}

async function writePluginSwitch(form: HostConfigForm | null, on: boolean, isCurrent: () => boolean): Promise<void> {
  const record = recordFor(form)
  if (!beginSubmission(record)) return
  let notice: PresetNoticeKind = null
  try {
    if (!isCurrent()) return
    const pref = await savePreference(on)
    notice = prefWriteNotice(on, pref.saved, pref.on, false)
  } finally {
    publish(record, { busy: false, notice })
  }
}

/** Turn the plugin aggregation on: only the plugin preference is written. */
export function enableConversationProgress(form: HostConfigForm | null, isCurrent: () => boolean): Promise<void> {
  return writePluginSwitch(form, true, isCurrent)
}

/** Turn the plugin aggregation off: only the plugin preference is written, independent of the host form's writability. */
export function disableConversationProgress(form: HostConfigForm | null, isCurrent: () => boolean): Promise<void> {
  return writePluginSwitch(form, false, isCurrent)
}
