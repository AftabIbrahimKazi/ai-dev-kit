import { expect, test } from 'claude-code/testing'
import { check, COMPACTED, expectedMarker, hasMarker, notice } from '../hooks/marker'

const bare = '# CLAUDE.md\n1. Begin every response with `[CX]`\n| Context code | [2-4 chars you choose] |\n'
const coded = '1. Begin every response with `[CX <Context code>]`\n| Context code | X7 |\n'

test('the expected marker follows the Context code row, and a placeholder row does not count', () => {
  expect(expectedMarker(bare)).toBe('[CX]')
  expect(expectedMarker(coded)).toBe('[CX X7]')
  expect(expectedMarker('no protocol here')).toBeNull()
})

test('a bracketed Context code reads the same as a bare one, and the reply must still carry it', () => {
  const bracketed = '1. Begin every response with `[CX <Context code>]`\n| Context code | [Z2] |\n'
  expect(expectedMarker(bracketed)).toBe('[CX Z2]')
  expect(check(bracketed, '[CX Z2] ok')).toBeNull()
  expect(check(bracketed, '[CX] ok')).toContain('missing [CX Z2]')
  expect(check(bracketed, 'ok')).toContain('missing [CX Z2]')
})

test('each way a marker can be wrong gets its own message', () => {
  const coded = '1. `[CX <Context code>]`\n| Context code | x001w |\n'
  const none = '1. `[CX]`\n| Context code | none |\n'
  expect(expectedMarker(coded)).toBe('[CX x001w]')
  expect(expectedMarker(none)).toBe('[CX]')
  expect(check(coded, '[CX x001w] ok')).toBeNull()
  expect(check(coded, 'ok')).toContain('missing [CX x001w]')
  expect(check(coded, '[CX] ok')).toContain('without the Context code')
  expect(check(coded, '[CX Q9] ok')).toContain('used the code "Q9"')
  expect(check(coded, '[CX x001w ok')).toContain('broken marker')
  expect(check(coded, '[CXx001w] ok')).toContain('broken marker')
  expect(check(none, '[CX Q9] ok')).toContain('sets no Context code')
  expect(check(none, '[CX] ok')).toBeNull()
})

test('a reply that starts with the marker passes, even after leading whitespace', () => {
  expect(hasMarker('[CX X7] done', '[CX X7]')).toBe(true)
  expect(hasMarker('\n[CX] done', '[CX]')).toBe(true)
  expect(hasMarker('[CX] done', '[CX X7]')).toBe(false) // wrong code
})

test('a missing or wrong marker gets a warning line, not a copy of the reply', () => {
  const out = check(coded, 'Added the footer.')
  expect(out).toContain('missing [CX X7]')
  expect(out).not.toContain('Added the footer.')
  expect(check(coded, '[CX X7] Added the footer.')).toBeNull()
})

test('it stays silent without a protocol, with no marker defined, or on an empty reply', () => {
  expect(check(null, 'hello')).toBeNull()
  expect(check('no marker defined', 'hello')).toBeNull()
  expect(check(bare, '   ')).toBeNull()
})

test('after a compaction the notice shows once, with or without the marker, and only under a protocol', () => {
  expect(notice(coded, '[CX X7] ok', true)).toBe(COMPACTED)
  expect(notice(coded, 'ok', true)).toContain('missing [CX X7]')
  expect(notice(coded, 'ok', true)).toContain('compacted')
  expect(notice(coded, '[CX X7] ok', false)).toBeNull()
  expect(notice(null, 'ok', true)).toBeNull()
})
