import { expect, test } from 'claude-code/testing'
import { digest, hasCard, isClean, parseOutput, groupPieces, splitFences, type Card, type Piece } from '../hooks/parse'
import { cardWidth, chartSvg } from '../hooks/svg'

const cardAt = (pieces: Piece[], i: number): Card | null => {
  const p = pieces[i]
  return p && p.type === 'card' ? p.card : null
}

const pad = (n: number): string => Array.from({ length: n }, (_, i) => `line ${i}`).join('\n')

test('short output is left alone', () => {
  expect(parseOutput('ok a\nok b')).toBeNull()
})

test('playwright list output becomes a tests card', () => {
  const out = `${pad(14)}\n  ok 1 [chromium] › smoke.spec.ts › boots (8.1s)\n  ok 2 [chromium] › smoke.spec.ts › nav (2.4s)\n\n  2 passed (12.4s)\n`
  const card = parseOutput(out)
  expect(card?.kind).toBe('tests')
  expect(card?.passed).toBe(2)
  expect(card?.failed).toBe(0)
  expect(card?.seconds).toBe(12.4)
  expect(card?.bars[0]?.value).toBe(8.1)
  expect(isClean(card!)).toBe(true)
})

test('ok-line output without totals is counted', () => {
  const lines = Array.from({ length: 20 }, (_, i) => `ok   case ${i}`).join('\n')
  const card = parseOutput(lines)
  expect(card?.passed).toBe(20)
  expect(card?.failed).toBe(0)
})

test('a failing line makes the card not clean', () => {
  const out = `${pad(15)}\nok   one\nnot ok two\n`
  const card = parseOutput(out)
  expect(card?.failed).toBe(1)
  expect(isClean(card!)).toBe(false)
})

test('next build routes become a build card sorted by size', () => {
  const rows = ['○ /a   1.2 kB   90 kB', '○ /b   3 kB   140 kB', 'ƒ /c   2 kB   101 kB'].join('\n')
  const card = parseOutput(`${pad(14)}\n${rows}\n`)
  expect(card?.kind).toBe('build')
  expect(card?.bars.map((b) => b.label)).toEqual(['/b', '/c', '/a'])
})

test('digest is short and the chart escapes labels', () => {
  const card = parseOutput(`${pad(15)}\nok   <b>x</b>\n  1 passed (1.0s)\n`)
  expect(digest(card!).split('\n').length).toBeLessThan(5)
  expect(chartSvg(card!)).not.toContain('<b>x</b>')
})

test('bar and strip fences in a reply become cards between text', () => {
  const text = 'Sizes:\n:::bar Bundle | kB\nmain=412\nvendor: 880\n:::\nDone.\n:::strip pass=12 fail=1 skip=2\n:::\n'
  const pieces = splitFences(text)
  expect(pieces.map((p) => p.type)).toEqual(['text', 'card', 'text', 'card'])
  const bar = cardAt(pieces, 1)
  expect(bar?.title).toBe('Bundle')
  expect(bar?.bars.map((b) => b.value)).toEqual([412, 880])
  const strip = cardAt(pieces, 3)
  expect(strip?.failed).toBe(1)
})

test('an unclosed or empty fence stays as text', () => {
  expect(hasCard(splitFences(':::bar T\nmain=1\n'))).toBe(false)
  expect(hasCard(splitFences(':::bar T\nnothing here\n:::\n'))).toBe(false)
  expect(hasCard(splitFences('plain reply'))).toBe(false)
})

test('pie and line fences carry their variant, and every chart is a valid svg string', () => {
  const pie = splitFences(':::pie Share | kB\na=3\nb=1\n:::\n')
  const line = splitFences(':::line Trend\nmon=1\ntue=4\nwed=2\n:::\n')
  expect(cardAt(pie, 0)?.variant).toBe('pie')
  expect(cardAt(line, 0)?.variant).toBe('line')
  for (const p of [pie, line, splitFences(':::bar T\na=1\nb=2\n:::\n'), splitFences(':::strip pass=3 fail=1\n:::\n')]) {
    const svg = chartSvg(cardAt(p, 0)!)
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg.endsWith('</svg>')).toBe(true)
  }
})

test('adjacent cards share one row group; text splits groups', () => {
  const pieces = splitFences(':::bar A\na=1\n:::\n:::pie B\nx=1\ny=2\n:::\nmid\n:::strip pass=1\n:::\n')
  const groups = groupPieces(pieces)
  expect(groups.map((g) => g.type)).toEqual(['cards', 'text', 'cards'])
  expect(groups[0]?.type === 'cards' ? groups[0].cards.length : 0).toBe(2)
})

test('card width follows the panel: one column when narrow, side by side when wide', () => {
  expect(cardWidth(undefined, 1)).toBe(520)
  expect(cardWidth(undefined, 2)).toBe(300)
  const narrow = cardWidth(60, 2)
  const wide = cardWidth(150, 2)
  expect(narrow).toBeGreaterThanOrEqual(300)
  expect(narrow).toBeLessThanOrEqual(560)
  expect(wide).toBeLessThan(560)
  expect(cardWidth(150, 1)).toBe(560)
  expect(chartSvg(cardAt(splitFences(':::bar T\na=1\n:::\n'), 0)!, 340)).toContain('width="340"')
})
