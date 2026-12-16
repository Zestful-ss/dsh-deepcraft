import { expect, test } from 'vitest'
import { progressPhase, selectProgress } from './focus'
import type { ProgressRow } from './focus'

const closedGroup = (expanded = false): ProgressRow => ({ kind: 'group', live: false, expanded })
const liveGroup = (expanded = false): ProgressRow => ({ kind: 'group', live: true, expanded })
const reply = (streaming = false): ProgressRow => ({ kind: 'reply', streaming })
const boundary: ProgressRow = { kind: 'boundary' }

test('the example turn keeps the latest reply and live group, folding every earlier row', () => {
  const rows = [closedGroup(), reply(), closedGroup(), reply(), liveGroup()]
  expect(selectProgress(rows)).toEqual({ earlier: [0, 1, 2], current: 4 })
})

test('a single live group needs no reveal button', () => {
  expect(selectProgress([liveGroup()])).toEqual({ earlier: [], current: 0 })
})

test('the streaming final reply stays visible with its live group', () => {
  const rows = [closedGroup(), reply(), closedGroup(), reply(true), liveGroup()]
  expect(selectProgress(rows)).toEqual({ earlier: [0, 1, 2], current: 4 })
})

test('without actions only the latest reply stays, the earlier record keeps the rest', () => {
  expect(selectProgress([reply(), reply(true)])).toEqual({ earlier: [0], current: null })
})

test('without a reply only the action rows stay', () => {
  expect(selectProgress([closedGroup(), liveGroup()])).toEqual({ earlier: [0], current: 1 })
})

test('an empty turn or a turn with no visible row hides nothing', () => {
  expect(selectProgress([])).toEqual({ earlier: [], current: null })
})

test('a boundary keeps the host view whole', () => {
  expect(selectProgress([closedGroup(), boundary, reply(), liveGroup()])).toEqual({ earlier: [], current: null })
})

test('a retry boundary keeps the host view whole', () => {
  expect(selectProgress([reply(), boundary])).toEqual({ earlier: [], current: null })
})

test('two live groups keep the host view whole', () => {
  expect(selectProgress([liveGroup(), liveGroup()])).toEqual({ earlier: [], current: null })
})

test('a live group followed by more text keeps the host view whole', () => {
  expect(selectProgress([liveGroup(), reply()])).toEqual({ earlier: [], current: null })
})

test('an earlier reply still streaming keeps the host view whole', () => {
  expect(selectProgress([reply(true), reply(), liveGroup()])).toEqual({ earlier: [], current: null })
})

test('the phase releases on the completed control and on unknown statuses', () => {
  expect(progressPhase('open', false, true)).toBe('release')
  expect(progressPhase('closed', false, true)).toBe('release')
  expect(progressPhase(undefined, false, false)).toBe('release')
  expect(progressPhase('unknown', false, false)).toBe('release')
})

test('holding and closed turns keep the temporary fold until the handoff', () => {
  expect(progressPhase('open', true, false)).toBe('hold')
  expect(progressPhase('closed', false, false)).toBe('hold')
  expect(progressPhase('closed', true, false)).toBe('hold')
})

test('an open, non-holding turn with no completion control stays live', () => {
  expect(progressPhase('open', false, false)).toBe('live')
})

test('a model error boundary keeps the host view, and a closed signal before the control mounts holds then releases', () => {
  expect(selectProgress([closedGroup(), boundary, reply(), liveGroup()])).toEqual({ earlier: [], current: null })
  expect(progressPhase('closed', false, false)).toBe('hold')
  expect(progressPhase('closed', false, true)).toBe('release')
  expect(progressPhase('open', true, false)).toBe('hold')
  expect(progressPhase('open', true, true)).toBe('release')
})
