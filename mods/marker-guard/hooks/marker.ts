// Pure rules for the marker-guard mod, unit-tested without the host.
// The [CX] marker (AI-01) lets the user see the AI still has the project context. This only reports a missing one.
export const PROTOCOL_FILES = ['CLAUDE.md', 'AGENTS.md']

// The marker the project's protocol file defines, or null when it defines none.
// A set Context code (a table row holding 2-4 letters/digits, bare or in square brackets) makes it `[CX <code>]`; otherwise `[CX]`.
// A placeholder such as `[2-4 chars you choose]` is not a code, and the reply must still start with the exact marker.
export function expectedMarker(protocol: string): string | null {
  if (!protocol.includes('[CX')) return null
  const row = /\|\s*Context code\s*\|\s*\[?([A-Za-z0-9]{1,12})\]?\s*\|/.exec(protocol)
  return row && row[1].toLowerCase() !== NO_CODE ? `[CX ${row[1]}]` : '[CX]'
}

const NO_CODE = 'none'
const CODE_OFFSET = '[CX '.length
const OPENING = /^\[CX(?: ([^\]\n]*))?\]/

export type Verdict = 'ok' | 'missing' | 'malformed' | 'no-code' | 'wrong-code' | 'unexpected-code'

// Compares the start of an answer with the marker the protocol file defines. The code is whatever the install wrote there.
export function classify(answer: string, marker: string): { verdict: Verdict; got: string | null } {
  const start = answer.trimStart()
  if (start.startsWith(marker)) return { verdict: 'ok', got: null }
  if (!start.startsWith('[CX')) return { verdict: 'missing', got: null }
  const opening = OPENING.exec(start)
  if (!opening) return { verdict: 'malformed', got: null }
  const got = opening[1] ?? null
  const code = marker === '[CX]' ? null : marker.slice(CODE_OFFSET, -1)
  if (code && got === null) return { verdict: 'no-code', got }
  if (!code) return { verdict: 'unexpected-code', got }
  return { verdict: 'wrong-code', got }
}

export const hasMarker = (answer: string, marker: string): boolean => answer.trimStart().startsWith(marker)

export const warning = (marker: string): string =>
  `[marker-guard] This reply is missing ${marker}, so the AI may have lost the project context. If answers look off, save state and start a new session (AI-03).`

const RESTART = 'If answers look off, save state and start a new session so CLAUDE.md is read again (AI-03).'

// One message per failure, so the user can tell a dropped marker from a wrong or half-written one.
export function describe(verdict: Verdict, marker: string, got: string | null): string | null {
  const head = '[marker-guard]'
  switch (verdict) {
    case 'ok': return null
    case 'missing': return warning(marker)
    case 'malformed': return `${head} This reply starts with a broken marker; this project expects ${marker}. ${RESTART}`
    case 'no-code': return `${head} This reply used [CX] without the Context code; this project expects ${marker}. The AI may be working from an older copy of CLAUDE.md. ${RESTART}`
    case 'wrong-code': return `${head} This reply used the code "${got}"; this project's Context code is "${marker.slice(CODE_OFFSET, -1)}", so ${marker} is expected. The code may have changed since this session started. ${RESTART}`
    case 'unexpected-code': return `${head} This reply used the code "${got}", but CLAUDE.md sets no Context code, so [CX] is expected. ${RESTART}`
  }
}

// Returns the warning to show beneath the reply (the host shows a changed text there), or null.
export function check(protocol: string | null, answer: string): string | null {
  if (!protocol || !answer.trim()) return null
  const marker = expectedMarker(protocol)
  if (!marker) return null
  const { verdict, got } = classify(answer, marker)
  return describe(verdict, marker, got)
}

// Shown once after the context is compacted: the marker may be repeated from the summary, so it proves less than usual.
export const COMPACTED =
  '[marker-guard] The context was just compacted, so the project standards may have left it. Ask the AI to restate which standards are loaded (AI-02) before it edits.'

// Combines the missing-marker warning with the one-time compaction notice. Returns null when neither applies.
export function notice(protocol: string | null, answer: string, compacted: boolean): string | null {
  const parts = [check(protocol, answer), protocol && compacted ? COMPACTED : null].filter(Boolean)
  return parts.length ? parts.join(' ') : null
}
