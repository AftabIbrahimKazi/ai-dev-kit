import { fmtCompact } from './num'
import type { Bar, Card } from './parse'

interface Section {
  body: string
  h: number
}

export const DEFAULT_WIDTH = 520
const PAD = 20
const TITLE_Y = 32
const BODY_TOP = 56
const ROW_HEIGHT = 28
const LABEL_SHARE = 0.34
const VALUE_ROOM = 58
const BAR_THICK = 12
const STRIP_HEIGHT = 18
const LEGEND_ROW = 26
const LEGEND_STEP = 100
const PIE_RADIUS = 74
const PIE_HOLE = 44
const PIE_WIDE = 420
const PLOT_HEIGHT = 132
const MAX_X_LABELS = 6
const MAX_DOTS = 12
const FULL_TURN = 360
const HALF_TURN = 180
const LIGHTEN = 0.28
const MIN_CARD = 300
const MIN_WIDE = 280
const MAX_CARD = 560
const UNKNOWN_PAIR = 300
const MAX_AVAIL = 1400
const GAP_PX = 16
const CELL_PX = 7.5
const GUTTER_PX = 56
const MAX_PER_ROW = 3
const TEXT = '#8a8f98'
const TITLE_TEXT = '#a7adb7'
const PASS = '#2e9e5b'
const FAIL = '#d64545'
const SKIP = '#9aa0a6'
const PALETTE: string[] = ['#4a8fe7', '#2e9e5b', '#e5a13a', '#c964c9', '#2cb5c4', '#e5604d', '#8a7be8', '#7aa83a']
const COLORS: string[] = [...PALETTE, PASS, FAIL, SKIP]
const BLUE = PALETTE[0] ?? '#4a8fe7'

export function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100)
}

function gid(color: string): string {
  return `g${color.slice(1)}`
}

function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number): number => Math.min(255, Math.round(c + (255 - c) * amount))
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

const STAGGER_MS = 45
const CSS = '@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes rise{from{transform:scaleY(0)}to{transform:scaleY(1)}}@keyframes fade{from{opacity:0}to{opacity:1}}@keyframes pop{from{opacity:0;transform:scale(.88)}to{opacity:1;transform:scale(1)}}@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}.grow{transform-box:fill-box;transform-origin:left center;animation:grow .55s cubic-bezier(.2,.8,.2,1) both}.pop{transform-box:fill-box;transform-origin:center;animation:pop .5s cubic-bezier(.2,.8,.2,1) both}.fade{animation:fade .45s ease-out both}.draw{stroke-dasharray:1;animation:draw .9s cubic-bezier(.3,.6,.2,1) both}@media (prefers-reduced-motion:reduce){.grow,.pop,.fade,.draw{animation:none}}'

function enter(anim: boolean, kind: string, index: number, extra: number = 0): string {
  if (!anim) return ''
  return ` class="${kind}" style="animation-delay:${index * STAGGER_MS + extra}ms"`
}

function defs(anim: boolean): string {
  const grads = COLORS.map(
    (c) => `<linearGradient id="${gid(c)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lighten(c, LIGHTEN)}"/><stop offset="1" stop-color="${c}"/></linearGradient>`,
  ).join('')
  const area = `<linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BLUE}" stop-opacity=".38"/><stop offset="1" stop-color="${BLUE}" stop-opacity="0"/></linearGradient>`
  const shadow = '<filter id="sh" x="-10%" y="-30%" width="120%" height="180%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="#000" flood-opacity=".35"/></filter>'
  const style = anim ? `<style>${CSS}</style>` : ''
  return `<defs>${grads}${area}${shadow}${style}</defs>`
}

function frame(inner: string, height: number, w: number, anim: boolean): string {
  const card = `<rect x=".5" y=".5" width="${w - 1}" height="${height - 1}" rx="12" fill="${TEXT}" fill-opacity=".07" stroke="${TEXT}" stroke-opacity=".3"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}">${defs(anim)}${card}${inner}</svg>`
}

function total(card: Card): number {
  return card.passed + card.failed + card.skipped
}

function headline(card: Card): string {
  if (card.title) return card.title
  if (card.kind === 'chart') return ''
  if (card.kind === 'build') return `build: ${card.failed ? `${card.failed} errors` : 'ok'}`
  const time = card.seconds === null ? '' : ` · ${card.seconds}s`
  return `${total(card)} tests${time}`
}

function title(card: Card, w: number): string {
  const head = `<text x="${PAD}" y="${TITLE_Y}" font-size="13" font-weight="700" fill="${TITLE_TEXT}">${esc(headline(card))}</text>`
  if (!card.note) return head
  const color = card.noteTone === 'up' ? PASS : card.noteTone === 'down' ? FAIL : TITLE_TEXT
  return `${head}<text x="${w - PAD}" y="${TITLE_Y}" font-size="12" font-weight="700" text-anchor="end" fill="${color}">${esc(card.note)}</text>`
}

function barRows(bars: Bar[], unit: string, y0: number, w: number, anim: boolean): Section {
  const label = Math.round(w * LABEL_SHARE)
  const barMax = Math.max(60, w - label - PAD - VALUE_ROOM)
  const max = Math.max(...bars.map((b) => b.value), 0.0001)
  const maxChars = Math.max(10, Math.floor((label - PAD) / 6.2))
  let body = ''
  bars.forEach((b, i) => {
    const y = y0 + i * ROW_HEIGHT
    const fillW = Math.max(BAR_THICK, Math.round((Math.max(b.value, 0) / max) * barMax))
    const text = b.label.length > maxChars ? `${b.label.slice(0, maxChars - 1)}…` : b.label
    const track = `<rect x="${label}" y="${y}" width="${barMax}" height="${BAR_THICK}" rx="${BAR_THICK / 2}" fill="${TEXT}" fill-opacity=".16"/>`
    const fill = `<rect x="${label}" y="${y}" width="${fillW}" height="${BAR_THICK}" rx="${BAR_THICK / 2}" fill="url(#${gid(BLUE)})" filter="url(#sh)"${enter(anim, 'grow', i)}/>`
    const name = `<text x="${PAD}" y="${y + 10}" font-size="11" fill="${TEXT}">${esc(text)}</text>`
    const value = `<text${enter(anim, 'fade', i, 250)} x="${label + barMax + 8}" y="${y + 10}" font-size="11" font-weight="600" fill="${TEXT}">${fmt(b.value)}${esc(unit)}</text>`
    body += track + fill + name + value
  })
  return { body, h: bars.length * ROW_HEIGHT }
}

function stripRows(card: Card, y0: number, w: number, anim: boolean): Section {
  const sum = total(card)
  const parts: Array<[number, string, string]> = [
    [card.passed, PASS, 'passed'],
    [card.failed, FAIL, 'failed'],
    [card.skipped, SKIP, 'skipped'],
  ]
  const inner = w - PAD * 2
  const clip = `<clipPath id="clip"><rect x="${PAD}" y="${y0}" width="${inner}" height="${STRIP_HEIGHT}" rx="${STRIP_HEIGHT / 2}"/></clipPath>`
  const track = `<rect x="${PAD}" y="${y0}" width="${inner}" height="${STRIP_HEIGHT}" rx="${STRIP_HEIGHT / 2}" fill="${TEXT}" fill-opacity=".16"/>`
  let x = PAD
  let segIndex = 0
  let segs = ''
  let legend = ''
  let lx = PAD
  for (const [n, color, name] of parts) {
    if (!n) continue
    const seg = Math.max(2, Math.round((n / sum) * inner))
    segs += `<rect x="${x}" y="${y0}" width="${seg}" height="${STRIP_HEIGHT}" fill="url(#${gid(color)})"${enter(anim, 'grow', segIndex)}/>`
    segIndex += 1
    x += seg
    legend += `<circle cx="${lx + 5}" cy="${y0 + STRIP_HEIGHT + 20}" r="5" fill="${color}"/><text x="${lx + 16}" y="${y0 + STRIP_HEIGHT + 24}" font-size="11" fill="${TEXT}">${n} ${name}</text>`
    lx += LEGEND_STEP
  }
  return { body: `${clip}${track}<g clip-path="url(#clip)">${segs}</g>${legend}`, h: STRIP_HEIGHT + 34 }
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
}

function arc(cx: number, cy: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, PIE_RADIUS, a0)
  const [x1, y1] = polar(cx, cy, PIE_RADIUS, a1)
  const [x2, y2] = polar(cx, cy, PIE_HOLE, a1)
  const [x3, y3] = polar(cx, cy, PIE_HOLE, a0)
  const large = a1 - a0 > HALF_TURN ? 1 : 0
  return `M${x0} ${y0}A${PIE_RADIUS} ${PIE_RADIUS} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${PIE_HOLE} ${PIE_HOLE} 0 ${large} 0 ${x3} ${y3}Z`
}

function pie(card: Card, y0: number, w: number, anim: boolean): Section {
  const items = card.bars.filter((b) => b.value > 0)
  const sum = items.reduce((s, b) => s + b.value, 0)
  const wide = w >= PIE_WIDE
  const cx = wide ? PAD + PIE_RADIUS + 6 : Math.round(w / 2)
  const cy = y0 + PIE_RADIUS + 4
  const legendTop = wide ? y0 + 8 : y0 + PIE_RADIUS * 2 + 24
  const dotX = wide ? cx + PIE_RADIUS + 36 : PAD + 6
  let angle = 0
  let slices = ''
  let legend = ''
  items.forEach((b, i) => {
    const color = PALETTE[i % PALETTE.length] ?? BLUE
    const sweep = (b.value / sum) * FULL_TURN
    const end = Math.min(angle + sweep, FULL_TURN - 0.01)
    slices += `<path d="${arc(cx, cy, angle, end)}" fill="url(#${gid(color)})" stroke="${TEXT}" stroke-opacity=".25" stroke-width="1.5" filter="url(#sh)"${enter(anim, 'pop', i)}/>`
    const ly = legendTop + i * LEGEND_ROW
    legend += `<circle cx="${dotX}" cy="${ly}" r="5" fill="${color}"/><text x="${dotX + 12}" y="${ly + 4}" font-size="11" fill="${TEXT}">${esc(b.label)}</text><text x="${w - PAD}" y="${ly + 4}" font-size="11" font-weight="600" text-anchor="end" fill="${TEXT}">${fmt(b.value)}${esc(card.unit)} · ${Math.round((b.value / sum) * 100)}%</text>`
    angle += sweep
  })
  const centre = `<text x="${cx}" y="${cy + 5}" font-size="14" font-weight="700" text-anchor="middle" fill="${TITLE_TEXT}">${fmt(sum)}</text>`
  const legendH = items.length * LEGEND_ROW + 8
  const h = wide ? Math.max(PIE_RADIUS * 2 + 8, legendH) : PIE_RADIUS * 2 + 24 + legendH
  return { body: slices + centre + legend, h }
}

function line(card: Card, y0: number, w: number, anim: boolean): Section {
  const pts = card.bars
  const ghost = card.ghost ?? []
  const all = [...pts, ...ghost].map((p) => p.value)
  const max = Math.max(...all, 0.0001)
  const min = Math.min(0, ...all)
  const left = PAD + 40
  const right = w - PAD - 8
  const span = max - min || 1
  const xAt = (i: number, n: number): number => left + (n === 1 ? 0 : (i / (n - 1)) * (right - left))
  const yAt = (v: number): number => y0 + PLOT_HEIGHT - ((v - min) / span) * PLOT_HEIGHT
  const xs = pts.map((_, i) => xAt(i, pts.length))
  const ys = pts.map((p) => yAt(p.value))
  let grid = ''
  for (const f of [0, 0.5, 1]) {
    const gy = y0 + PLOT_HEIGHT - f * PLOT_HEIGHT
    grid += `<line x1="${left}" y1="${gy}" x2="${right}" y2="${gy}" stroke="${TEXT}" stroke-opacity=".22"/><text x="${left - 6}" y="${gy + 4}" font-size="10" text-anchor="end" fill="${TEXT}">${fmtCompact(min + f * span)}</text>`
  }
  const path = pts.map((_, i) => `${i ? 'L' : 'M'}${xs[i]} ${ys[i]}`).join('')
  const area = `${path}L${xs[xs.length - 1]} ${y0 + PLOT_HEIGHT}L${xs[0]} ${y0 + PLOT_HEIGHT}Z`
  const ghostPath = ghost.map((p, i) => `${i ? 'L' : 'M'}${xAt(i, ghost.length)} ${yAt(p.value)}`).join('')
  const ghostEl = ghostPath ? `<path d="${ghostPath}" fill="none" stroke="${TEXT}" stroke-opacity=".85" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round"/>` : ''
  const stroke = `<path d="${path}" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" filter="url(#sh)"${anim ? ' pathLength="1" class="draw"' : ''}/>`
  const step = Math.ceil(pts.length / MAX_X_LABELS)
  const showDots = pts.length <= MAX_DOTS
  let marks = ''
  pts.forEach((p, i) => {
    const isLast = i === pts.length - 1
    if (showDots || isLast) {
      marks += `<circle cx="${xs[i]}" cy="${ys[i]}" r="${isLast ? 5 : 4}" fill="${BLUE}" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5"/>`
    }
    if (i % step === 0 || isLast) {
      marks += `<text x="${xs[i]}" y="${y0 + PLOT_HEIGHT + 16}" font-size="10" text-anchor="middle" fill="${TEXT}">${esc(p.label)}</text>`
    }
  })
  const lastX = xs[xs.length - 1] ?? right
  const lastY = ys[ys.length - 1] ?? y0
  const lastV = pts[pts.length - 1]?.value ?? 0
  marks += `<text x="${lastX}" y="${lastY - 11}" font-size="11" font-weight="700" text-anchor="end" fill="${TITLE_TEXT}">${fmtCompact(lastV)}</text>`
  const legendY = y0 + PLOT_HEIGHT + 36
  const legend = ghostEl
    ? `<circle cx="${left + 4}" cy="${legendY}" r="4" fill="${BLUE}"/><text x="${left + 14}" y="${legendY + 4}" font-size="10" fill="${TEXT}">now</text><line x1="${left + 60}" y1="${legendY}" x2="${left + 80}" y2="${legendY}" stroke="${TEXT}" stroke-width="2" stroke-dasharray="5 4"/><text x="${left + 86}" y="${legendY + 4}" font-size="10" fill="${TEXT}">initial</text>`
    : ''
  const h = PLOT_HEIGHT + 24 + (ghostEl ? LEGEND_ROW : 0)
  return { body: `${grid}<path d="${area}" fill="url(#area)"${enter(anim, 'fade', 6)}/>${ghostEl}${stroke}${marks}${legend}`, h }
}

function sections(card: Card, y0: number, w: number, anim: boolean): Section {
  if (card.variant === 'pie') return pie(card, y0, w, anim)
  if (card.variant === 'line') return line(card, y0, w, anim)
  if (card.variant === 'strip') return stripRows(card, y0, w, anim)
  if (card.kind === 'tests') {
    const s = stripRows(card, y0, w, anim)
    const b = card.bars.length ? barRows(card.bars, card.unit, y0 + s.h + 6, w, anim) : { body: '', h: 0 }
    return { body: s.body + b.body, h: s.h + (b.h ? b.h + 6 : 0) }
  }
  return barRows(card.bars, card.unit, y0, w, anim)
}

export function chartSvg(card: Card, width: number = DEFAULT_WIDTH, anim: boolean = false): string {
  const w = Math.max(MIN_CARD, Math.round(width))
  const s = sections(card, BODY_TOP, w, anim)
  return frame(title(card, w) + s.body, BODY_TOP + s.h + PAD + 6, w, anim)
}

export function availPx(columns: number | undefined): number {
  if (!columns) return DEFAULT_WIDTH
  return Math.min(MAX_AVAIL, Math.max(MIN_CARD, Math.floor(columns * CELL_PX) - GUTTER_PX))
}

const TRACK_WIDTH = 150
const TRACK_HEIGHT = 18
const THUMB = 7
const AMBER = '#e5a13a'

export function trackSvg(value: number, min: number, max: number, initial: number): string {
  const pad = THUMB + 1
  const inner = TRACK_WIDTH - pad * 2
  const frac = (v: number): number => (max === min ? 0 : (Math.min(max, Math.max(min, v)) - min) / (max - min))
  const x = (v: number): number => pad + frac(v) * inner
  const color = value === initial ? BLUE : AMBER
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK_WIDTH}" height="${TRACK_HEIGHT}" viewBox="0 0 ${TRACK_WIDTH} ${TRACK_HEIGHT}">${defs(false)}<rect x="${pad}" y="7" width="${inner}" height="4" rx="2" fill="${TEXT}" fill-opacity=".28"/><rect x="${pad}" y="7" width="${Math.max(0, x(value) - pad)}" height="4" rx="2" fill="${color}"/><line x1="${x(initial)}" y1="3" x2="${x(initial)}" y2="15" stroke="${TEXT}" stroke-opacity=".7" stroke-width="1.5"/><circle cx="${x(value)}" cy="9" r="${THUMB}" fill="${color}" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.5" filter="url(#sh)"/></svg>`
}

export function cardWidth(columns: number | undefined, count: number): number {
  if (!columns) return count >= 2 ? UNKNOWN_PAIR : DEFAULT_WIDTH
  const avail = availPx(columns)
  let perRow = 1
  for (let n = Math.min(count, MAX_PER_ROW); n >= 2; n--) {
    if (avail >= n * MIN_WIDE + (n - 1) * GAP_PX) {
      perRow = n
      break
    }
  }
  return Math.min(MAX_CARD, Math.floor((avail - GAP_PX * (perRow - 1)) / perRow))
}

export function altText(card: Card): string {
  const counts = card.kind === 'tests' ? `${card.passed} passed, ${card.failed} failed, ${card.skipped} skipped` : ''
  const rows = card.bars.map((b) => `${b.label} ${b.value}${card.unit}`).join(', ')
  return [headline(card), counts, rows].filter(Boolean).join('; ')
}
