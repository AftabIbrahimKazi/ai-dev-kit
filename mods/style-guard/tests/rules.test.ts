import { expect, test } from 'claude-code/testing'
import { addedComments, due, isCommentLine, levelFrom, reminderText } from '../hooks/rules'

test('added comments: blocks new comment lines in code files', () => {
  expect(addedComments('a.ts', 'x', 'x\n// set it\nconst a = 1')).toEqual(['// set it'])
  expect(addedComments('a.ts', 'x', 'const a = 1 // one')).toHaveLength(1)
  expect(addedComments('a.css', 'x', '/* hdr */\n.a {}')).toHaveLength(1)
  expect(addedComments('a.py', '', '# note\nx = 1')).toEqual(['# note'])
})

test('added comments: allows directives, strings, old comments and other file types', () => {
  expect(addedComments('a.ts', 'x', 'const u = "http://x.y"')).toEqual([])
  expect(addedComments('a.ts', 'x', '// @ts-expect-error legacy\nfoo()')).toEqual([])
  expect(addedComments('a.ts', '// old\nx', '// old\ny')).toEqual([])
  expect(addedComments('a.md', '', '// hi')).toEqual([])
  expect(addedComments('a.json', '', '// hi')).toEqual([])
  expect(addedComments('run.sh', '', '#!/bin/sh\necho hi')).toEqual([])
})

test('comment line detection follows the file type', () => {
  expect(isCommentLine('  * text', '.ts')).toBe(true)
  expect(isCommentLine('# heading', '.ts')).toBe(false)
  expect(isCommentLine('x = 1 # one', '.py')).toBe(true)
})

test('level is read from the comment-style skill and defaults to none', () => {
  expect(levelFrom('**Active level: terse**')).toBe('terse')
  expect(levelFrom('no line here')).toBe('none')
})

test('reminder: first prompt, after a compaction, then every Nth', () => {
  expect(due(1, false, 8)).toBe(true)
  expect(due(2, false, 8)).toBe(false)
  expect(due(8, false, 8)).toBe(true)
  expect(due(3, true, 8)).toBe(true)
  expect(due(8, false, 0)).toBe(false)
})

test('reminder text carries the testing line only with a Playwright config', () => {
  expect(reminderText({ playwright: false, comments: true })).not.toContain('Playwright')
  expect(reminderText({ playwright: true, comments: false })).toContain('QA-E2E-06')
  expect(reminderText({ playwright: true, comments: false })).not.toContain('AI-11')
})
