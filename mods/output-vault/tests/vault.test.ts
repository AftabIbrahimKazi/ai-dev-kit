import { expect, test } from 'claude-code/testing'
import { block, promptWith, vault } from '../hooks/vault'

const long = Array.from({ length: 200 }, (_, i) => `line ${i} pad-${i}x padding padding padding`).join('\n')
const withError = long.replace('line 100 ', 'ERROR line 100 ')

test('short output is untouched', () => {
  expect(vault('a\nb\nc', 'p')).toBeUndefined()
})

test('long output becomes a digest with head, tail and path', () => {
  const v = vault(long, '.claude/vault/x.txt')
  expect(v?.digest.includes('line 0 ')).toBe(true)
  expect(v?.digest.includes('line 199 ')).toBe(true)
  expect(v?.digest.includes('.claude/vault/x.txt')).toBe(true)
  expect(v?.digest.includes('line 100 ')).toBe(false)
  expect((v?.digest.length ?? 99999) < long.length / 2).toBe(true)
})

test('failure lines in the middle survive', () => {
  const v = vault(withError, 'p')
  expect(v?.digest.includes('ERROR line 100')).toBe(true)
})

test('prompt gets blocks appended', () => {
  expect(promptWith('hi', [])).toBe('hi')
  expect(promptWith('hi', [block('Bash', 'out')]).includes('[full output of Bash]\nout')).toBe(true)
})


import { relevant } from '../hooks/vault'

test('prompt that names an omitted line pulls just those lines', () => {
  const v = vault(long, 'p')
  const got = relevant('what about pad-100x?', long, v?.digest ?? '')
  expect(got.some((l) => l.startsWith('line 100 '))).toBe(true)
  expect(got.length <= 30).toBe(true)
})

test('prompt with no overlap pulls nothing', () => {
  const v = vault(long, 'p')
  expect(relevant('refactor the sidebar', long, v?.digest ?? '').length).toBe(0)
})

test('a commit hash pulls the whole commit entry', () => {
  const log = Array.from({ length: 40 }, (_, i) => `commit h${i}abcdef\nAuthor: A <a@b>\nDate: day ${i}\n\n    subject ${i}\n    \n    body ${i}\n`).join('\n')
  const v = vault(log.repeat(3), 'p')
  const got = relevant('what did commit h20abcdef change', log.repeat(3), v?.digest ?? '')
  expect(got.some((l) => l.includes('subject 20'))).toBe(true)
  expect(got.some((l) => l.includes('subject 21'))).toBe(false)
})
