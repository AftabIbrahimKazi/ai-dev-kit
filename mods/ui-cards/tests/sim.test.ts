import { expect, test } from 'claude-code/testing'
import { compile } from '../hooks/expr'
import { groupPieces, hasCard, splitFences } from '../hooks/parse'
import { fmtCompact, fmtNum } from '../hooks/num'
import { bump, defaults, parseSim, series } from '../hooks/sim'
import { chartSvg, trackSvg } from '../hooks/svg'

const FENCE = ':::sim Savings | £\nx=year 0..30\nrate=5 0..15 step 0.5\nstart=1000 0..10000 step 500\ny=start*(1+rate/100)^x\n:::\n'

test('formulas evaluate with precedence, powers and functions', () => {
  expect(Math.round((compile('start*(1+rate/100)^x')?.({ start: 1000, rate: 5, x: 2 }) ?? 0) * 100)).toBe(110250)
  expect(compile('-2^2')?.({})).toBe(-4)
  expect(compile('2^3^2')?.({})).toBe(512)
  expect(compile('sqrt(16)+min(1,2)*3')?.({})).toBe(7)
  expect(Math.round((compile('pi*2')?.({}) ?? 0) * 1000)).toBe(6283)
})

test('bad or unsafe formulas are refused or evaluate to NaN, never run code', () => {
  expect(compile('1 +')).toBeNull()
  expect(compile('foo(1)')).toBeNull()
  expect(compile('1) + (2')).toBeNull()
  expect(compile('x'.repeat(300))).toBeNull()
  expect(compile('constructor')?.({})).toBeNaN()
  expect(compile('a.b')).toBeNull()
})

test('a sim fence parses into params, axis and formula', () => {
  const sim = parseSim('Savings | £', FENCE.split('\n').slice(1, -2).join('\n'))
  expect(sim?.params.map((p) => p.name)).toEqual(['rate', 'start'])
  expect(sim?.params[0]?.step).toBe(0.5)
  expect(sim?.xMax).toBe(30)
  expect(parseSim('t', 'x=a 0..1\ny=1')).toBeNull()
  expect(parseSim('t', 'p=1 0..2\ny=p')).toBeNull()
  expect(parseSim('t', 'x=a 5..1\np=1 0..2\ny=p')).toBeNull()
})

test('changing a param changes the projection; steps clamp to the range', () => {
  const sim = parseSim('Savings | £', FENCE.split('\n').slice(1, -2).join('\n'))!
  const base = series(sim, defaults(sim))
  const more = series(sim, bump(sim, defaults(sim), 'rate', 1))
  const last = (c: typeof base): number => c.bars[c.bars.length - 1]?.value ?? 0
  expect(last(more)).toBeGreaterThan(last(base))
  expect(base.bars.length).toBe(24)
  let v = defaults(sim)
  for (let i = 0; i < 100; i++) v = bump(sim, v, 'rate', 1)
  expect(v.rate).toBe(15)
  expect(bump(sim, defaults(sim), 'nope', 1)).toEqual(defaults(sim))
})

test('a sim piece is its own group with a stable key', () => {
  const a = splitFences(`before\n${FENCE}after\n`)
  const b = splitFences(`before\n${FENCE}after\n`)
  expect(hasCard(a)).toBe(true)
  expect(groupPieces(a).map((g) => g.type)).toEqual(['text', 'sim', 'text'])
  const key = (ps: typeof a): string => {
    const s = ps.find((p) => p.type === 'sim')
    return s && s.type === 'sim' ? s.key : ''
  }
  expect(key(a)).toBe(key(b))
  expect(key(a)).not.toBe('')
})

test('numbers group thousands and shorten large values', () => {
  expect(fmtNum(1234567.891)).toBe('1,234,567.89')
  expect(fmtNum(-1500)).toBe('-1,500')
  expect(fmtCompact(842)).toBe('842')
  expect(fmtCompact(15000)).toBe('15k')
  expect(fmtCompact(2500000)).toBe('2.5M')
  expect(fmtCompact(Number.NaN)).toBe('-')
})

test('an unchanged sim has no ghost line; a changed one shows initial and a signed delta', () => {
  const sim = parseSim('Savings | £', FENCE.split('\n').slice(1, -2).join('\n'))!
  const same = series(sim, defaults(sim))
  expect(same.ghost).toBeUndefined()
  expect(same.noteTone).toBe('flat')
  const up = series(sim, bump(sim, defaults(sim), 'rate', 5))
  expect(up.ghost?.length).toBe(24)
  expect(up.noteTone).toBe('up')
  expect(up.note?.includes('+')).toBe(true)
  const down = series(sim, bump(sim, defaults(sim), 'rate', -5))
  expect(down.noteTone).toBe('down')
  const svg = chartSvg(up, 480)
  expect(svg.includes('stroke-dasharray')).toBe(true)
  expect(svg.includes('initial')).toBe(true)
})

test('the track svg marks the initial value and moves the thumb', () => {
  const at = (v: number): string => trackSvg(v, 0, 10, 5)
  expect(at(5)).not.toBe(at(9))
  expect(at(5).startsWith('<svg')).toBe(true)
  expect(trackSvg(3, 5, 5, 5).startsWith('<svg')).toBe(true)
})
