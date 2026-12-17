import type { Card } from './parse'

export type View = 'table' | 'bar' | 'pie' | 'line'

export interface Column {
  name: string
  values: number[]
  unit: string
}

export interface TableData {
  raw: string
  labelHeader: string
  labels: string[]
  cols: Column[]
}

export type Chunk = { type: 'text'; text: string } | { type: 'table'; table: TableData; key: string }

const MIN_ROWS = 2
const MAX_ROWS = 12
const MAX_PIE_ROWS = 8
const AUTO_CHART_MIN_ROWS = 3
const SHARE_LOW = 95
const SHARE_HIGH = 105
const TIME_SHARE = 0.7
const HASH_SEED = 5381
const HASH_MOD = 4294967296
const NUMBER = /^[~≈]?\s*([-+−])?\s*[£$€]?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(%|[A-Za-zµ]{0,4})\s*$/
const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/
const TIME_LABEL = [
  /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i,
  /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i,
  /^(19|20)\d{2}(-\d{2}(-\d{2})?)?$/,
  /^q[1-4]\b/i,
  /^(week|wk|day|month|year|m|w|d|y)\s*\d+/i,
]
const TIME_HEADER = /date|time|month|year|week|day|quarter|period|when/i
const SHARE_HEADER = /share|percent|%|proportion|split|breakdown/i

export function hashOf(text: string): string {
  let h = HASH_SEED
  for (let i = 0; i < text.length; i++) h = (h * 33 + text.charCodeAt(i)) % HASH_MOD
  return h.toString(36)
}

function clean(cell: string): string {
  return cell.replace(/[*_`]/g, '').trim()
}

function cellsOf(line: string): string[] {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return t.split(/(?<!\\)\|/).map((c) => clean(c.replace(/\\\|/g, '|')))
}

function numeric(cell: string): { value: number; unit: string } | null {
  const m = NUMBER.exec(clean(cell))
  if (!m) return null
  const n = Number((m[2] ?? '').replace(/,/g, ''))
  if (!Number.isFinite(n)) return null
  return { value: m[1] === '-' || m[1] === '−' ? -n : n, unit: m[3] ?? '' }
}

function build(rows: string[][], raw: string): TableData | null {
  const header = rows[0]
  const body = rows.slice(2)
  if (!header || body.length < MIN_ROWS || body.length > MAX_ROWS) return null
  const width = header.length
  if (body.some((r) => r.length !== width)) return null
  const cols: Column[] = []
  let label = -1
  for (let c = 0; c < width; c++) {
    const parsed = body.map((r) => numeric(r[c] ?? ''))
    const all = parsed.every((p) => p !== null)
    const first = parsed[0]
    const unit = first ? first.unit : ''
    const uniform = parsed.every((p) => p !== null && p.unit === unit)
    if (all && uniform) {
      cols.push({ name: header[c] ?? '', values: parsed.map((p) => p?.value ?? 0), unit })
    } else if (label < 0) {
      label = c
    }
  }
  if (!cols.length) return null
  const labelIndex = label < 0 ? 0 : label
  if (label < 0) cols.shift()
  if (!cols.length) return null
  return { raw, labelHeader: header[labelIndex] ?? '', labels: body.map((r) => r[labelIndex] ?? ''), cols }
}

function textChunks(text: string): Chunk[] {
  const lines = text.split('\n')
  const out: Chunk[] = []
  let buf: string[] = []
  const flush = (): void => {
    if (buf.length) out.push({ type: 'text', text: buf.join('\n') })
    buf = []
  }
  let i = 0
  while (i < lines.length) {
    const head = lines[i] ?? ''
    const sep = lines[i + 1] ?? ''
    if (head.trim().startsWith('|') && head.includes('|') && sep.includes('|') && sep.includes('-') && SEPARATOR.test(sep)) {
      let j = i + 2
      while (j < lines.length && (lines[j] ?? '').trim().startsWith('|')) j++
      const block = lines.slice(i, j)
      const table = build(block.map(cellsOf), block.join('\n'))
      if (table) {
        flush()
        out.push({ type: 'table', table, key: hashOf(table.raw) })
        i = j
        continue
      }
    }
    buf.push(head)
    i++
  }
  flush()
  return out
}

export function splitTables(text: string): Chunk[] {
  const out: Chunk[] = []
  let last = 0
  for (const m of text.matchAll(/```[\s\S]*?```/g)) {
    const at = m.index ?? 0
    out.push(...textChunks(text.slice(last, at)))
    out.push({ type: 'text', text: m[0] })
    last = at + m[0].length
  }
  out.push(...textChunks(text.slice(last)))
  return out.filter((c) => c.type === 'table' || c.text.trim() !== '')
}

function isTimeLike(t: TableData): boolean {
  if (TIME_HEADER.test(t.labelHeader)) return true
  const hits = t.labels.filter((l) => TIME_LABEL.some((re) => re.test(l))).length
  return hits / t.labels.length >= TIME_SHARE
}

function canPie(col: Column, rows: number): boolean {
  const sum = col.values.reduce((s, v) => s + v, 0)
  return rows >= MIN_ROWS && rows <= MAX_PIE_ROWS && sum > 0 && col.values.every((v) => v >= 0)
}

export function availableViews(t: TableData, colIndex: number): View[] {
  const col = t.cols[colIndex] ?? t.cols[0]
  const views: View[] = ['table', 'bar']
  if (col && canPie(col, t.labels.length)) views.push('pie')
  views.push('line')
  return views
}

export function defaultView(t: TableData, colIndex: number): View {
  const col = t.cols[colIndex] ?? t.cols[0]
  if (!col || t.labels.length < AUTO_CHART_MIN_ROWS) return 'table'
  if (isTimeLike(t)) return 'line'
  const sum = col.values.reduce((s, v) => s + v, 0)
  const sharesLikely = (col.unit === '%' && sum >= SHARE_LOW && sum <= SHARE_HIGH) || (SHARE_HEADER.test(col.name) && sum >= SHARE_LOW && sum <= SHARE_HIGH)
  if (sharesLikely && canPie(col, t.labels.length)) return 'pie'
  return 'bar'
}

export function tableCard(t: TableData, colIndex: number, view: Exclude<View, 'table'>): Card {
  const col = t.cols[colIndex] ?? t.cols[0]
  const name = col?.name ?? ''
  const title = t.labelHeader ? `${name} by ${t.labelHeader}` : name
  const bars = t.labels.map((label, i) => ({ label: label.length > 38 ? `${label.slice(0, 35)}...` : label, value: col?.values[i] ?? 0 }))
  return { kind: 'chart', variant: view, title, passed: 0, failed: 0, skipped: 0, seconds: null, bars, unit: col?.unit ?? '', failures: [] }
}
