import { parseSim, type Sim } from './sim'
import { hashOf, splitTables, type TableData } from './table'

export type Variant = 'bar' | 'strip' | 'pie' | 'line'

export interface Bar {
  label: string
  value: number
}

export interface Card {
  kind: 'tests' | 'build' | 'chart'
  title?: string
  variant?: Variant
  ghost?: Bar[]
  note?: string
  noteTone?: 'up' | 'down' | 'flat'
  passed: number
  failed: number
  skipped: number
  seconds: number | null
  bars: Bar[]
  unit: string
  failures: string[]
}

const MIN_LINES = 15
const MAX_BARS = 8
const MAX_FAILURES = 8
const LABEL_MAX = 38
const KB_PER_MB = 1024
const MS_PER_SECOND = 1000
const ROUTE_ROW = /^\s*[○●◐ƒλ]\s+(\S+)\s+([\d.]+)\s*(B|kB|MB)\s+([\d.]+)\s*(B|kB|MB)/
const TIMED_ROW = /^\s*(?:ok|✓|√|x|✘|×)?\s*(.*?)\s*\((\d+(?:\.\d+)?)(ms|s)\)\s*$/
const SUMMARY_ROW = /^\d+\s+(?:passed|failed|skipped|flaky)\b/
const PASS_ROW =/^\s*(?:ok|✓|√)\s/
const FAIL_ROW = /^\s*(?:not ok|✘|×|FAIL)\b/
const BUILD_ERROR = /error TS\d+|Failed to compile|^\s*Error:/

function g(m: RegExpExecArray, i: number): string {
  return m[i] ?? ''
}

function count(text: string, re: RegExp): number {
  const m = re.exec(text)
  return m ? Number(m[1]) : 0
}

function toKb(value: string, unit: string): number {
  const n = Number(value)
  if (unit === 'MB') return n * KB_PER_MB
  if (unit === 'B') return n / KB_PER_MB
  return n
}

function shorten(label: string): string {
  return label.length > LABEL_MAX ? `${label.slice(0, LABEL_MAX - 3)}...` : label
}

function topBars(bars: Bar[]): Bar[] {
  return [...bars].sort((a, b) => b.value - a.value).slice(0, MAX_BARS)
}

function parseBuild(lines: string[]): Card | null {
  const bars: Bar[] = []
  for (const line of lines) {
    const m = ROUTE_ROW.exec(line)
    if (m) bars.push({ label: shorten(g(m, 1)), value: Math.round(toKb(g(m, 4), g(m, 5)) * 10) / 10 })
  }
  if (!bars.length) return null
  const failures = lines.filter((l) => BUILD_ERROR.test(l)).map((l) => l.trim()).slice(0, MAX_FAILURES)
  return { kind: 'build', passed: 0, failed: failures.length, skipped: 0, seconds: null, bars: topBars(bars), unit: 'kB', failures }
}

function parseTests(text: string, lines: string[]): Card | null {
  let passed = count(text, /(\d+)\s+passed/) + count(text, /^# pass (\d+)/m)
  let failed = count(text, /(\d+)\s+failed/) + count(text, /^# fail (\d+)/m)
  const skipped = count(text, /(\d+)\s+skipped/)
  if (!passed && !failed) {
    passed = lines.filter((l) => PASS_ROW.test(l)).length
    failed = lines.filter((l) => FAIL_ROW.test(l)).length
  }
  if (!passed && !failed) return null
  const bars: Bar[] = []
  for (const line of lines) {
    const m = TIMED_ROW.exec(line)
    const label = m ? g(m, 1) : ''
    if (!m || !label || SUMMARY_ROW.test(label)) continue
    const seconds = g(m, 3) === 'ms' ? Number(g(m, 2)) / MS_PER_SECOND : Number(g(m, 2))
    bars.push({ label: shorten(label.replace(/^\d+\s+/, '')), value: Math.round(seconds * 100) / 100 })
  }
  const total = /\((\d+(?:\.\d+)?)(ms|s)\)\s*$/m.exec(text.split(/\r?\n/).filter((l) => /passed|failed/.test(l)).join('\n'))
  const seconds = total ? (total[2] === 'ms' ? Number(total[1]) / MS_PER_SECOND : Number(total[1])) : null
  const failures = lines.filter((l) => FAIL_ROW.test(l)).map((l) => l.trim()).slice(0, MAX_FAILURES)
  return { kind: 'tests', passed, failed, skipped, seconds, bars: topBars(bars), unit: 's', failures }
}

const FENCE = /^:::(bar|strip|pie|line|sim)[ \t]*([^\n]*)\n([\s\S]*?)^:::[ \t]*$/gm
const BAR_ROW = /^\s*(.+?)\s*[=:]\s*(-?\d+(?:\.\d+)?)\s*$/
const MAX_FENCE_BARS = 12

export type Piece =
  | { type: 'text'; text: string }
  | { type: 'card'; card: Card }
  | { type: 'sim'; sim: Sim; key: string }
  | { type: 'table'; table: TableData; key: string }

function variantOf(name: string): Variant | null {
  return name === 'bar' || name === 'strip' || name === 'pie' || name === 'line' ? name : null
}

function barCard(header: string, body: string, variant: Variant): Card | null {
  const [title, unit] = header.split('|').map((s) => s.trim())
  const bars: Bar[] = []
  for (const line of body.split(/\r?\n/)) {
    const m = BAR_ROW.exec(line)
    if (m) bars.push({ label: shorten(g(m, 1)), value: Number(g(m, 2)) })
  }
  if (!bars.length) return null
  return { kind: 'chart', variant, title: title || undefined, passed: 0, failed: 0, skipped: 0, seconds: null, bars: bars.slice(0, MAX_FENCE_BARS), unit: unit ?? '', failures: [] }
}

function stripCard(header: string, body: string): Card | null {
  const text = `${header} ${body}`
  const passed = count(text, /pass(?:ed)?\s*=\s*(\d+)/)
  const failed = count(text, /fail(?:ed)?\s*=\s*(\d+)/)
  const skipped = count(text, /skip(?:ped)?\s*=\s*(\d+)/)
  if (!passed && !failed && !skipped) return null
  return { kind: 'tests', variant: 'strip', passed, failed, skipped, seconds: null, bars: [], unit: '', failures: [] }
}

export function splitFences(text: string): Piece[] {
  const pieces: Piece[] = []
  let last = 0
  for (const m of text.matchAll(FENCE)) {
    const name = g(m, 1)
    const variant = variantOf(name)
    const sim = name === 'sim' ? parseSim(g(m, 2), g(m, 3)) : null
    const card = variant === null ? null : variant === 'strip' ? stripCard(g(m, 2), g(m, 3)) : barCard(g(m, 2), g(m, 3), variant)
    if (!card && !sim) continue
    const at = m.index ?? 0
    if (text.slice(last, at).trim()) pieces.push({ type: 'text', text: text.slice(last, at) })
    if (sim) pieces.push({ type: 'sim', sim, key: hashOf(m[0]) })
    else if (card) pieces.push({ type: 'card', card })
    last = at + m[0].length
  }
  if (text.slice(last).trim()) pieces.push({ type: 'text', text: text.slice(last) })
  return pieces
}

export function splitAll(text: string): Piece[] {
  const out: Piece[] = []
  for (const p of splitFences(text)) {
    if (p.type !== 'text') {
      out.push(p)
      continue
    }
    for (const c of splitTables(p.text)) out.push(c)
  }
  return out
}

export type Group =
  | { type: 'text'; text: string }
  | { type: 'cards'; cards: Card[] }
  | { type: 'sim'; sim: Sim; key: string }
  | { type: 'table'; table: TableData; key: string }

export function groupPieces(pieces: Piece[]): Group[] {
  const out: Group[] = []
  for (const p of pieces) {
    const last = out[out.length - 1]
    if (p.type === 'text' || p.type === 'sim' || p.type === 'table') out.push(p)
    else if (last && last.type === 'cards') last.cards.push(p.card)
    else out.push({ type: 'cards', cards: [p.card] })
  }
  return out
}

export function hasCard(pieces: Piece[]): boolean {
  return pieces.some((p) => p.type !== 'text')
}

export function parseOutput(stdout: string): Card | null {
  const lines = stdout.split(/\r?\n/)
  if (lines.length < MIN_LINES) return null
  return parseBuild(lines) ?? parseTests(stdout, lines)
}

export function digest(card: Card): string {
  const parts: string[] = []
  if (card.kind === 'tests') {
    const time = card.seconds === null ? '' : ` (${card.seconds}s)`
    parts.push(`tests: ${card.passed} passed, ${card.failed} failed, ${card.skipped} skipped${time}`)
  } else {
    const top = card.bars[0]
    const largest = top ? `${top.label} ${top.value} kB` : 'n/a'
    parts.push(`build: ${card.bars.length}+ routes, largest ${largest}, ${card.failed} errors`)
  }
  for (const f of card.failures) parts.push(f)
  parts.push('(long log condensed by ui-cards; rerun the command for the full text)')
  return parts.join('\n')
}

export function isClean(card: Card): boolean {
  return card.failed === 0 && card.failures.length === 0
}
