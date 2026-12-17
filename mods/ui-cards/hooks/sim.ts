import { compile, type Compiled, type Vars } from './expr'
import { fmtCompact } from './num'
import type { Bar, Card } from './parse'

export interface Param {
  name: string
  value: number
  min: number
  max: number
  step: number
}

export interface Sim {
  title: string
  unit: string
  xLabel: string
  xMin: number
  xMax: number
  params: Param[]
  formula: string
  fn: Compiled
}

const SAMPLES = 24
const DEFAULT_STEPS = 20
const MAX_PARAMS = 6
const DECIMALS = 6
const NUM = '(-?\\d+(?:\\.\\d+)?)'
const AXIS = new RegExp(`^x\\s*=\\s*(.*?)\\s*${NUM}\\.\\.${NUM}\\s*$`, 'i')
const PARAM = new RegExp(`^([a-z_]\\w*)\\s*=\\s*${NUM}\\s+${NUM}\\.\\.${NUM}(?:\\s+step\\s+(\\d+(?:\\.\\d+)?))?\\s*$`, 'i')
const FORMULA = /^y\s*=\s*(.+)$/i

function tidy(n: number): number {
  return Number(n.toFixed(DECIMALS))
}

function pick(m: RegExpExecArray, i: number): string {
  return m[i] ?? ''
}

export function parseSim(header: string, body: string): Sim | null {
  const [title, unit] = header.split('|').map((s) => s.trim())
  let axis: { label: string; min: number; max: number } | null = null
  let formula = ''
  const params: Param[] = []
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const f = FORMULA.exec(line)
    if (f) {
      formula = pick(f, 1)
      continue
    }
    const a = AXIS.exec(line)
    if (a) {
      axis = { label: pick(a, 1) || 'x', min: Number(pick(a, 2)), max: Number(pick(a, 3)) }
      continue
    }
    const p = PARAM.exec(line)
    if (p && params.length < MAX_PARAMS && pick(p, 1).toLowerCase() !== 'x') {
      const min = Number(pick(p, 3))
      const max = Number(pick(p, 4))
      const step = p[5] ? Number(p[5]) : tidy((max - min) / DEFAULT_STEPS)
      params.push({ name: pick(p, 1), value: Number(pick(p, 2)), min, max, step: step > 0 ? step : 1 })
    }
  }
  const fn = compile(formula)
  if (!axis || !fn || axis.max <= axis.min || !params.length) return null
  return { title: title ?? '', unit: unit ?? '', xLabel: axis.label, xMin: axis.min, xMax: axis.max, params, formula, fn }
}

export function defaults(sim: Sim): Vars {
  const v: Vars = {}
  for (const p of sim.params) v[p.name] = p.value
  return v
}

export function bump(sim: Sim, values: Vars, name: string, steps: number): Vars {
  const p = sim.params.find((q) => q.name === name)
  if (!p) return values
  const cur = values[name] ?? p.value
  const next = Math.min(p.max, Math.max(p.min, tidy(cur + steps * p.step)))
  return { ...values, [name]: next }
}

function curve(sim: Sim, values: Vars): Bar[] {
  const bars: Bar[] = []
  for (let i = 0; i < SAMPLES; i++) {
    const x = sim.xMin + ((sim.xMax - sim.xMin) * i) / (SAMPLES - 1)
    const y = sim.fn({ ...values, x })
    if (Number.isFinite(y)) bars.push({ label: String(tidy(x)), value: tidy(y) })
  }
  return bars
}

function lastOf(bars: Bar[]): number {
  return bars[bars.length - 1]?.value ?? 0
}

export function series(sim: Sim, values: Vars): Card {
  const bars = curve(sim, values)
  const initial = curve(sim, defaults(sim))
  const changed = sim.params.some((p) => (values[p.name] ?? p.value) !== p.value)
  const end = lastOf(bars)
  const start = lastOf(initial)
  const delta = start ? ((end - start) / Math.abs(start)) * 100 : 0
  const note = changed ? `${fmtCompact(end)} · ${delta >= 0 ? '+' : ''}${Math.round(delta)}%` : `end ${fmtCompact(end)}`
  const noteTone: Card['noteTone'] = changed && delta > 0 ? 'up' : changed && delta < 0 ? 'down' : 'flat'
  const unit = sim.unit ? ` (${sim.unit})` : ''
  const title = `${sim.title || 'Projection'}${unit} by ${sim.xLabel}`
  return { kind: 'chart', variant: 'line', title, note, noteTone, ghost: changed ? initial : undefined, passed: 0, failed: 0, skipped: 0, seconds: null, bars, unit: '', failures: [] }
}
