export const MIN_CHARS = 4000
export const HEAD_LINES = 10
export const TAIL_LINES = 10
export const MAX_KEPT = 20
export const MAX_SHARE = 0.6
const FAILURE = /\b(error|errors|fail|failed|failure|exception|traceback|fatal|denied|panic|warn|warning)\b/i

export interface Vaulted {
  digest: string
  lines: number
  chars: number
}

export function vault(text: string, path: string): Vaulted | undefined {
  if (text.length < MIN_CHARS) return undefined
  const lines = text.split('\n')
  if (lines.length <= HEAD_LINES + TAIL_LINES) return undefined
  const head = lines.slice(0, HEAD_LINES)
  const tail = lines.slice(lines.length - TAIL_LINES)
  const middle = lines.slice(HEAD_LINES, lines.length - TAIL_LINES)
  const hits = middle.filter((l) => FAILURE.test(l)).slice(0, MAX_KEPT)
  const omitted = middle.length - hits.length
  const note = `[${omitted} of ${lines.length} lines omitted, ${text.length} chars; full output: ${path}]`
  const digest = [...head, ...(hits.length > 0 ? ['[matching lines]', ...hits] : []), note, ...tail].join('\n')
  if (digest.length > text.length * MAX_SHARE) return undefined
  return { digest, lines: lines.length, chars: text.length }
}

export function promptWith(prompt: string, blocks: readonly string[]): string {
  if (blocks.length === 0) return prompt
  return `${prompt}\n\n${blocks.join('\n\n')}`
}

export function block(label: string, text: string): string {
  return `[full output of ${label}]\n${text}\n[end of output]`
}

const STOP = new Set(['this', 'that', 'with', 'from', 'what', 'which', 'when', 'where', 'there', 'their', 'have', 'does', 'would', 'could', 'should', 'about', 'into', 'than', 'then', 'them', 'they', 'were', 'will', 'your', 'please', 'output', 'above', 'last', 'show', 'tell', 'make', 'need', 'want', 'file', 'files', 'line', 'lines'])
const MAX_TOKEN_LINES = 8
const MAX_PICKED = 30
const MAX_BLOCK = 8

export function tokensOf(prompt: string): string[] {
  const found = prompt.toLowerCase().match(/[a-z0-9_./:-]{4,}/g) ?? []
  return [...new Set(found.filter((t) => !STOP.has(t)))]
}

function blockAround(lines: string[], i: number): [number, number] {
  const last = lines.length - 1
  if (/^commit\s/.test(lines[i] ?? '')) {
    let to = i
    while (to < last && to - i < MAX_BLOCK && !/^commit\s/.test(lines[to + 1] ?? '')) to++
    return [i, to]
  }
  let from = i
  while (from > 0 && i - from < MAX_BLOCK && (lines[from - 1] ?? '').trim() !== '') from--
  let to = i
  while (to < last && to - i < MAX_BLOCK && (lines[to + 1] ?? '').trim() !== '') to++
  return [Math.max(0, from - 1), Math.min(last, to + 1)]
}

export function relevant(prompt: string, text: string, digest: string): string[] {
  const shown = new Set(digest.split('\n'))
  const lines = text.split('\n')
  const lower = lines.map((l) => l.toLowerCase())
  const picked = new Set<number>()
  for (const token of tokensOf(prompt)) {
    const at: number[] = []
    lower.forEach((l, i) => {
      if (l.includes(token)) at.push(i)
    })
    if (at.length === 0 || at.length > MAX_TOKEN_LINES) continue
    if (at.every((i) => shown.has(lines[i] ?? ''))) continue
    for (const i of at) {
      const [from, to] = blockAround(lines, i)
      for (let j = from; j <= to; j++) picked.add(j)
    }
  }
  return [...picked].sort((a, b) => a - b).slice(0, MAX_PICKED).map((i) => lines[i] ?? '')
}
