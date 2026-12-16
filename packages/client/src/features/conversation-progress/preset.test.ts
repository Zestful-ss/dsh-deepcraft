import { expect, test } from 'vitest'
import {
  CHAT_PRESET, applyChatPreset, chatFormReadiness, chatPresetOps, matchesPreset, prefWriteNotice,
  presetWriteNotice,
} from './preset'

const ready = {
  status: 'ready',
  value: { ...CHAT_PRESET, performanceUsage: 'compact', linkOpening: 'sidebar' },
  revision: 7,
  writable: true,
}

test('the preset matches all three fields exactly and ignores unrelated ones', () => {
  expect(matchesPreset({ ...CHAT_PRESET, linkOpening: 'sidebar', performanceUsage: 'compact' })).toBe(true)
  expect(matchesPreset({ ...CHAT_PRESET })).toBe(true)
  expect(matchesPreset({ ...CHAT_PRESET, transcriptView: 'verbose' })).toBe(false)
  expect(matchesPreset({ ...CHAT_PRESET, collapseTiming: 'next-input' })).toBe(false)
  expect(matchesPreset({ ...CHAT_PRESET, foldedReplies: 'all' })).toBe(false)
})

test('missing fields and non-objects never count as the preset', () => {
  expect(matchesPreset({ transcriptView: 'standard', collapseTiming: 'completion' })).toBe(false)
  expect(matchesPreset({ ...CHAT_PRESET, transcriptView: 'normal' })).toBe(false)
  expect(matchesPreset({ ...CHAT_PRESET, transcriptView: 'expanded' })).toBe(false)
  expect(matchesPreset(null)).toBe(false)
  expect(matchesPreset(undefined)).toBe(false)
  expect(matchesPreset('standard')).toBe(false)
  expect(matchesPreset([])).toBe(false)
})

test('each of the three fields can be missing on its own', () => {
  for (const field of Object.keys(CHAT_PRESET)) {
    const value: Record<string, unknown> = { ...CHAT_PRESET }
    delete value[field]
    expect(matchesPreset(value)).toBe(false)
  }
})

test('the snapshot readiness names loading, unavailable, read-only and ready from real snapshot fields', () => {
  const form = { mutate: async () => true, subscribe: () => () => {} }
  expect(chatFormReadiness(form, { status: 'loading', value: undefined, revision: undefined, writable: false })).toBe('loading')
  expect(chatFormReadiness(form, { status: 'unavailable', value: undefined, revision: undefined, writable: false })).toBe('unavailable')
  expect(chatFormReadiness(form, { ...ready, writable: false })).toBe('readOnly')
  expect(chatFormReadiness(form, { ...ready, revision: undefined })).toBe('unavailable')
  expect(chatFormReadiness(form, ready)).toBe('ready')
})

test('missing service faces, a missing service, and a non-numeric revision make the host write unavailable', () => {
  expect(chatFormReadiness(null, ready)).toBe('unavailable')
  expect(chatFormReadiness(undefined, ready)).toBe('unavailable')
  expect(chatFormReadiness({ subscribe: () => () => {} }, ready)).toBe('unavailable')
  expect(chatFormReadiness({ mutate: async () => true }, ready)).toBe('unavailable')
  expect(chatFormReadiness({ mutate: async () => true, subscribe: () => () => {} }, { ...ready, revision: Number.NaN })).toBe('unavailable')
})

test('the atomic write carries the three set operations under the snapshot revision and reads its result back', async () => {
  let revisionRead = -1
  let operations: readonly { op: 'set', path: string[], value: string }[] = []
  const value: Record<string, unknown> = { ...CHAT_PRESET, performanceUsage: 'compact', linkOpening: 'new-tab' }
  const form = {
    getSnapshot: () => ({ status: 'ready', value, revision: 12, writable: true }),
    set: () => undefined,
    mutate: async (ops: readonly { op: 'set', path: string[], value: string }[], expected?: number) => {
      operations = ops
      revisionRead = expected ?? -1
      for (const op of ops) value[op.path[0]] = op.value
      return true
    },
    subscribe: () => () => {},
  }
  expect(await applyChatPreset(form)).toBe(true)
  expect(revisionRead).toBe(12)
  expect(operations).toEqual([
    { op: 'set', path: ['transcriptView'], value: 'standard' },
    { op: 'set', path: ['collapseTiming'], value: 'completion' },
    { op: 'set', path: ['foldedReplies'], value: 'final' },
  ])
  expect(value.performanceUsage).toBe('compact')
  expect(value.linkOpening).toBe('new-tab')
})

test('a refused write or a read-back mismatch stops the preset', async () => {
  const value: Record<string, unknown> = { transcriptView: 'verbose', collapseTiming: 'next-input', foldedReplies: 'all' }
  const refused = {
    getSnapshot: () => ({ status: 'ready', value, revision: 3, writable: true }),
    set: () => undefined,
    mutate: async () => false,
    subscribe: () => () => {},
  }
  expect(await applyChatPreset(refused)).toBe(false)
  const drifted = {
    getSnapshot: () => ({ status: 'ready', value: { ...value, transcriptView: 'standard' }, revision: 3, writable: true }),
    set: () => undefined,
    mutate: async () => true,
    subscribe: () => () => {},
  }
  expect(await applyChatPreset(drifted)).toBe(false)
})

test('an unwritable, loading or incapable form never calls mutate', async () => {
  let called = 0
  const mutate = async () => { called += 1; return true }
  const subscribe = () => () => {}
  const value = { ...CHAT_PRESET }
  const set = () => undefined
  expect(await applyChatPreset({ getSnapshot: () => ({ status: 'loading', value, revision: 1, writable: true }), set, mutate, subscribe })).toBe(false)
  expect(await applyChatPreset({ getSnapshot: () => ({ status: 'ready', value, revision: 1, writable: false }), set, mutate, subscribe })).toBe(false)
  expect(await applyChatPreset({ getSnapshot: () => ({ status: 'ready', value, revision: undefined, writable: true }), set, mutate, subscribe })).toBe(false)
  expect(await applyChatPreset({ getSnapshot: () => ({ status: 'ready', value, revision: 1, writable: true }), set, subscribe })).toBe(false)
  expect(called).toBe(0)
})

test('the ops list names the host path for each preset field', () => {
  expect(chatPresetOps().map(op => op.path[0])).toEqual(['transcriptView', 'collapseTiming', 'foldedReplies'])
  expect(chatPresetOps().every(op => op.op === 'set')).toBe(true)
})

test('the preset notice separates host refusal, host-only success and full success', () => {
  expect(presetWriteNotice({ accepted: false, matches: false, prefWanted: true, prefSaved: false, prefOn: false })).toBe('refused')
  expect(presetWriteNotice({ accepted: true, matches: false, prefWanted: true, prefSaved: false, prefOn: false })).toBe('refused')
  expect(presetWriteNotice({ accepted: true, matches: true, prefWanted: true, prefSaved: false, prefOn: false })).toBe('partial')
  expect(presetWriteNotice({ accepted: true, matches: true, prefWanted: true, prefSaved: true, prefOn: false })).toBe('partial')
  expect(presetWriteNotice({ accepted: true, matches: true, prefWanted: true, prefSaved: true, prefOn: true })).toBe(null)
  expect(presetWriteNotice({ accepted: true, matches: true, prefWanted: false, prefSaved: false, prefOn: false })).toBe(null)
})

test('the plugin preference notice reports success only on the requested read-back value', () => {
  expect(prefWriteNotice(true, true, true, false)).toBe(null)
  expect(prefWriteNotice(false, true, false, false)).toBe(null)
  expect(prefWriteNotice(true, false, false, false)).toBe('saveFailed')
  expect(prefWriteNotice(true, true, false, false)).toBe('saveFailed')
  expect(prefWriteNotice(false, true, true, false)).toBe('saveFailed')
  expect(prefWriteNotice(false, false, true, false)).toBe('saveFailed')
  expect(prefWriteNotice(true, false, false, true)).toBe('partial')
})
