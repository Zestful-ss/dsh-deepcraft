import { expect, test } from 'vitest'
import { messageFoldLimit, shouldFoldMessage } from './message-folding'
import { isLongTextPaste, PASTE_MIN_CHARACTERS, PASTE_MIN_LINES } from './paste-quotes'

test('the fold cap follows the viewport inside its floor and ceiling', () => {
  expect(messageFoldLimit(600)).toBe(192)
  expect(messageFoldLimit(300)).toBe(180)
  expect(messageFoldLimit(2000)).toBe(280)
})

test('799 characters never fold, 800 may', () => {
  expect(shouldFoldMessage(799, 400, 192)).toBe(false)
  expect(shouldFoldMessage(800, 400, 192)).toBe(true)
})

test('the natural height must clear the cap plus the fade tail, the equality boundary stays open', () => {
  const limit = 192
  expect(shouldFoldMessage(800, limit + 24, limit)).toBe(false)
  expect(shouldFoldMessage(800, limit + 25, limit)).toBe(true)
})

test('a height verdict is re-run against a recomputed cap when the viewport changes', () => {
  const height = 300
  const small = messageFoldLimit(560)
  const large = messageFoldLimit(2000)
  expect(shouldFoldMessage(800, height, small)).toBe(true)
  expect(shouldFoldMessage(800, height, large)).toBe(false)
})

test('a paste shorter than the character threshold passes, one reaching it is quoted', () => {
  expect(isLongTextPaste('x'.repeat(PASTE_MIN_CHARACTERS - 1))).toBe(false)
  expect(isLongTextPaste('x'.repeat(PASTE_MIN_CHARACTERS))).toBe(true)
})

test('the line count quotes at sixteen lines, not fifteen', () => {
  const lines = (count: number) => Array.from({ length: count }, (_, at) => `line ${at + 1}`).join('\n')
  expect(isLongTextPaste(lines(PASTE_MIN_LINES - 1))).toBe(false)
  expect(isLongTextPaste(lines(PASTE_MIN_LINES))).toBe(true)
})

test('a CRLF pair is one line break, and a lone carriage return breaks a line too', () => {
  const fifteen = Array.from({ length: 15 }, (_, at) => `line ${at + 1}`)
  // 15 logical lines joined as 16 CRLF pairs would be 16 lines if each pair counted twice.
  expect(isLongTextPaste(fifteen.join('\r\n'))).toBe(false)
  const sixteen = Array.from({ length: 16 }, (_, at) => `line ${at + 1}`)
  expect(isLongTextPaste(sixteen.join('\r\n'))).toBe(true)
  expect(isLongTextPaste(sixteen.join('\r'))).toBe(true)
})

test('the empty line behind a single trailing newline is no line of the paste', () => {
  const fifteen = Array.from({ length: 15 }, (_, at) => `line ${at + 1}`).join('\n')
  expect(isLongTextPaste(`${fifteen}\n`)).toBe(false)
  const sixteen = Array.from({ length: 16 }, (_, at) => `line ${at + 1}`).join('\n')
  expect(isLongTextPaste(`${sixteen}\n`)).toBe(true)
})

test('blank and empty pastes pass through', () => {
  expect(isLongTextPaste('')).toBe(false)
  expect(isLongTextPaste('   \n\t  \n   ')).toBe(false)
})

test('characters count after the line-break normalization: the intake reads the length the editor will hold', () => {
  // 1200 raw UTF-16 units, but the CRLF pair collapses to one under the normalization — short of the threshold.
  const shrunk = `${'x'.repeat(600)}\r\n${'y'.repeat(598)}`
  expect(shrunk.length).toBe(PASTE_MIN_CHARACTERS)
  expect(isLongTextPaste(shrunk)).toBe(false)
  // One more raw unit keeps the normalized length at the threshold.
  const held = `${'x'.repeat(600)}\r\n${'y'.repeat(599)}`
  expect(held.replace(/\r\n?/g, '\n').length).toBe(PASTE_MIN_CHARACTERS)
  expect(isLongTextPaste(held)).toBe(true)
})
