import type { Register } from 'claude-code'
import { relevant, vault } from './vault'

interface ShellOut {
  stdout?: string
  stderr?: string
}

interface Entry {
  tool: string
  path: string
  lines: number
  chars: number
  text: string
  digest: string
  served: boolean
}

const MAX_ENTRIES = 40
const KEEP_MS = 3 * 24 * 3600 * 1000
const entries = new Map<string, Entry>()

function remember(id: string, entry: Entry): void {
  entries.set(id, entry)
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest !== undefined) entries.delete(oldest)
  }
}

async function vaultDir($: any): Promise<string | undefined> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  return home ? `${String(home).replace(/\\/g, '/')}/.ai-dev-kit/vault` : undefined
}

async function logDbNote($: any, file: string): Promise<string> {
  try {
    const cli = '.claude/skills/log-db/cli.js'
    if (!(await $.fs.exists(cli))) return ''
    const r = await $.process.run(['node', cli, 'add', file, '--auto'], { timeoutMs: 15000 })
    const run = r.exitCode === 0 ? String(r.stdout).trim() : ''
    return run ? `\n[log-db run ${run}: node ${cli} errors ${run} | search ${run} <words> | lines ${run} <from>-<to>]` : ''
  } catch {
    return ''
  }
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    entries.clear()
    try {
      const dir = await vaultDir($)
      if (dir && (await $.fs.exists(dir))) {
        const now = Date.now()
        for (const f of await $.fs.list(dir)) if (f.kind === 'file' && now - f.mtimeMs > KEEP_MS) await $.fs.remove(`${dir}/${f.name}`)
      }
    } catch {}
    return next(e)
  }).catch(($, e, next) => next(e))

  {
    on('tool.call', { tool: /^(Bash|PowerShell)$/ }, async ($, e, next) => {
      const ran = await next(e)
      try {
        if (ran.deny !== undefined || ran.isError === true || !ran.result) return ran
        const out: ShellOut = ran.result
        const text = out.stdout ?? ''
        const dir = await vaultDir($)
        if (!dir) return ran
        const full = `${dir}/${e.tool_use_id}.txt`
        const v = vault(text, full)
        if (!v) return ran
        await $.fs.write(full, text)
        remember(e.tool_use_id, { tool: e.tool, path: full, lines: v.lines, chars: v.chars, text, digest: v.digest, served: false })
        return { ...ran, result: { ...ran.result, stdout: v.digest + (await logDbNote($, full)) } }
      } catch {
        return ran
      }
    }).catch(($, e, next) => next(e))
  }

  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    try {
      const entry = entries.get(e.props.tool_use_id)
      if (!entry) return next(e)
      const { Box, Text } = $.ui.resolve(e)
      return (
        <Box gap="sm">
          {await next(e)}
          <Text dimColor>{`Full output kept outside the context: ${entry.lines} lines, ${entry.chars} chars`}</Text>
        </Box>
      )
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => next(e))

  on('prompt.submit', async ($, e, next) => {
    if (e.command) return next(e)
    const blocks: string[] = []
    for (const entry of entries.values()) {
      if (entry.served) continue
      const lines = relevant(e.text, entry.text, entry.digest)
      if (lines.length === 0) continue
      entry.served = true
      blocks.push(`[omitted lines of ${entry.tool} output matching your prompt]\n${lines.join('\n')}`)
    }
    if (blocks.length === 0) return next(e)
    return next({ ...e, text: `${e.text}\n\n${blocks.join('\n\n')}` })
  }).catch(($, e, next) => next(e))
}
