import type { Register } from 'claude-code'
import { addedComments, checked, denyMessage, due, everyFrom, levelFrom, norm, reminderText, type Config, type EditInput } from './rules'

interface Project {
  cfg: Config
  level: string
  playwright: boolean
}

interface Host {
  fs: { exists(path: string): Promise<boolean>; read(path: string): Promise<string> }
}

const PLAYWRIGHT_CONFIGS: string[] = ['playwright.config.ts', 'playwright.config.js', 'playwright.config.mjs']
const DEFAULT_SKILL_ROOT = '.claude/skills'

let project: Project | null = null
let prompts = 0
let compacted = false

async function readJson<T>($: Host, file: string, empty: T): Promise<T> {
  try {
    if (await $.fs.exists(file)) return JSON.parse(await $.fs.read(file))
  } catch {
    return empty
  }
  return empty
}

async function load($: Host): Promise<Project> {
  if (project) return project
  const cfg = await readJson<Config>($, '.claude/style-guard.json', {})
  const manifest = await readJson<{ skillRoot?: string }>($, '.ai-dev-kit.json', {})
  const root = typeof manifest.skillRoot === 'string' ? manifest.skillRoot : DEFAULT_SKILL_ROOT
  let level = 'terse'
  try {
    const f = `${root}/comment-style/SKILL.md`
    if (await $.fs.exists(f)) level = levelFrom(await $.fs.read(f))
  } catch {
    level = 'terse'
  }
  let playwright = false
  for (const f of PLAYWRIGHT_CONFIGS) {
    try {
      if (await $.fs.exists(f)) playwright = true
    } catch {
      continue
    }
  }
  project = { cfg, level, playwright }
  return project
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    project = null
    prompts = 0
    compacted = false
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.compact', async ($, e, next) => {
    const r = await next(e)
    try {
      if (e.trigger !== 'precompute' && !('skip' in r && r.skip)) compacted = true
    } catch {
      return r
    }
    return r
  }).catch(($, e, next) => next(e))

  on('prompt.submit', async ($, e, next) => {
    try {
      if (!e.command && e.text.trim().length >= 4 && (!e.origin || ['composer', 'bridge', 'sdk'].includes(e.origin.kind))) {
        const p = await load($)
        if (p.cfg.reminder !== 'off') {
          prompts++
          if (due(prompts, compacted, everyFrom(p.cfg))) {
            compacted = false
            const line = reminderText({ playwright: p.playwright, comments: p.level === 'none' && p.cfg.comments !== 'off' })
            return next({ ...e, context: [...(e.context ?? []), line] })
          }
        }
      }
    } catch {
      return next(e)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: ['Edit', 'Write'] }, async ($, e, next) => {
    try {
      const p = await load($)
      const ev: EditInput = e
      const file = norm(String(ev.file_path ?? ''))
      if (p.level !== 'none' || p.cfg.comments === 'off' || !file || !checked(file)) return next(e)
      const after = ev.new_string ?? ev.content ?? ''
      let before = ev.old_string ?? ''
      if (typeof ev.content === 'string') {
        try {
          before = (await $.fs.exists(file)) ? await $.fs.read(file) : ''
        } catch {
          before = ''
        }
      }
      const found = addedComments(file, before, after)
      if (found.length) return { deny: denyMessage(found) }
    } catch {
      return next(e)
    }
    return next(e)
  }).catch(($, e, next) => next(e))
}
