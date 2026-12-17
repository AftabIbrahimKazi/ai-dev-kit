export interface Config {
  comments?: 'auto' | 'off'
  reminder?: 'off' | 'on'
  every?: number
}

export interface EditInput {
  file_path?: string
  old_string?: string
  new_string?: string
  content?: string
}

const SLASH: string[] = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.scss', '.java', '.c', '.cpp', '.cs', '.go', '.rs', '.php']
const HASH: string[] = ['.py', '.sh', '.rb', '.yml', '.yaml']
const ALLOWED = /@ts-(check|nocheck|expect-error|ignore)|eslint-(disable|enable)|stylelint-(disable|enable)|prettier-ignore|webpackChunkName|noqa|type:\s*ignore|istanbul|c8 ignore|@license|@preserve|^\s*\/\/\/\s*<reference|^#!/
const SNIPPET_MAX = 70
const SHOWN_MAX = 5
const DEFAULT_EVERY = 8

export function norm(p: string): string {
  return String(p).replace(/\\/g, '/')
}

export function extOf(file: string): string {
  const m = /\.[A-Za-z0-9]+$/.exec(norm(file))
  return m ? m[0].toLowerCase() : ''
}

export function levelFrom(skillText: string): string {
  return /\*\*Active level:\s*(\w+)\*\*/.exec(skillText)?.[1] ?? 'none'
}

export function everyFrom(cfg: Config): number {
  return typeof cfg.every === 'number' && cfg.every >= 0 ? cfg.every : DEFAULT_EVERY
}

function stripStrings(line: string): string {
  return line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""')
}

export function isCommentLine(line: string, ext: string): boolean {
  const code = stripStrings(line)
  if (SLASH.includes(ext)) {
    if (/^\s*(\/\/|\/\*|\*(?!\/)|\*\/)/.test(code)) return true
    if (/\S\s+\/\/\s/.test(code)) return true
    return /\S\s*\/\*.*\*\/\s*$/.test(code) && !/\/\*\s*webpack/.test(code)
  }
  if (HASH.includes(ext)) {
    if (/^\s*#(?!!)/.test(code)) return true
    return /\S\s+#\s/.test(code)
  }
  return false
}

export function checked(file: string): boolean {
  const e = extOf(file)
  return SLASH.includes(e) || HASH.includes(e)
}

export function addedComments(file: string, before: string, after: string): string[] {
  if (!checked(file)) return []
  const ext = extOf(file)
  const known = new Set<string>(before.split(/\r?\n/).map((l) => l.trim()))
  const found: string[] = []
  for (const line of after.split(/\r?\n/)) {
    const t = line.trim()
    if (!t || known.has(t) || ALLOWED.test(line)) continue
    if (isCommentLine(line, ext)) found.push(t.length > SNIPPET_MAX ? `${t.slice(0, SNIPPET_MAX)}...` : t)
  }
  return found
}

export function denyMessage(found: string[]): string {
  const shown = found.slice(0, SHOWN_MAX).map((f) => `  ${f}`).join('\n')
  return `comment-style is "none" (AI-11): this edit adds comments. Remove them and retry; put a non-obvious why in the end-of-turn note or commit message.\n${shown}`
}

export function reminderText(opts: { playwright: boolean; comments: boolean }): string {
  const parts: string[] = ['AI-17: write every file mention as a markdown link with the short name as text, e.g. [file.ts:12](src/file.ts#L12); never backticks or a bare path in prose.']
  if (opts.comments) parts.push('AI-11: write no code comments.')
  if (opts.playwright) {
    parts.push('QA-E2E-06: test UI and browsers with Playwright (/e2e) or the project test scripts; use computer-use, Claude desktop, the built-in browser or the Chrome extension only when the user asks.')
  }
  return parts.join(' ')
}

export function due(prompts: number, afterCompact: boolean, every: number): boolean {
  if (afterCompact || prompts === 1) return true
  return every > 0 && prompts % every === 0
}
