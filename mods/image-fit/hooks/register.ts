import type { Register } from 'claude-code'

// Before an image Read, run the optimize-assets skill's fit.js and read its smaller copy instead. fit.js measures the smallest text in the
// picture and shrinks only as far as that text stays readable; it never enlarges and never touches the original. Whatever goes wrong
// (no engine, a bad file, a timeout, a failed read of the copy) the original is read as asked. There is deliberately no on/off command:
// to read the original, the person asks for it in the prompt ("full quality", "original resolution", "don't shrink"), and that turn passes through.
const IMAGE = /\.(png|jpe?g|webp|gif|bmp)$/i
const FULL = /\b(full|original|native|max(imum)?)[ -](quality|resolution|size|res)\b|\bun-?compressed\b|\bpixel[- ]perfect\b|\bdo(n'?t| not) (shrink|resize|downscale|compress)\b|\bwithout (shrinking|resizing|downscal\w*|compress\w*)\b/i
const norm = (p: string) => p.split(String.fromCharCode(92)).join('/')

async function findEngine($: any): Promise<string | null> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  const candidates = [
    '.claude/skills/optimize-assets/fit.js',
    `${home}/.claude/skills/optimize-assets/fit.js`,
    'skills/workflow/optimize-assets.fit.js',
  ]
  for (const c of candidates) if (await $.fs.exists(c)) return c
  return null
}

export const register: Register = (on) => {
  let wantsFull = false // set by the prompt, so it holds for every image read in that turn
  const warned = new Set<string>()

  on('prompt.submit', async ($, e, next) => {
    wantsFull = FULL.test(e.text ?? '')
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    let fitted: any = null
    try {
      const file = e.file_path
      if (wantsFull || !file || !IMAGE.test(file) || /ai-dev-kit-fit\//.test(norm(file))) return next(e)
      const engine = await findEngine($)
      if (!engine) return next(e)
      const r = await $.process.run(['node', engine, file, '--json'], { timeoutMs: 20000 })
      if (r.exitCode !== 0) return next(e)
      const j = JSON.parse(r.stdout.trim().split('\n')[0])
      if (j.changed && j.path && j.to && j.from) fitted = j
      else if (j.detailLimited && !warned.has(file)) {
        // Too tall or wide to keep its text at one size: nothing to shrink, but the model should know small text may not be legible.
        warned.add(file)
        const ran = await next(e)
        const prior = 'context' in ran && ran.context ? ran.context : []
        return { ...ran, context: [...prior, `image-fit: this image is ${j.from.w}x${j.from.h}; its small text may be unreadable at the size the model sees. Read it in sections, or ask the user for a crop.`] } as typeof ran
      }
      if (!fitted) return next(e)
    } catch {
      return next(e) // a fitting problem must never turn a good read into an error
    }
    const ran = await next({ ...e, file_path: fitted.path })
    if ('deny' in ran && ran.deny) return ran
    const prior = 'context' in ran && ran.context ? ran.context : []
    const saved = fitted.tokensBefore ? Math.round((1 - fitted.tokensAfter / fitted.tokensBefore) * 100) : 0
    const note = `image-fit: this is a ${fitted.to.w}x${fitted.to.h} preview of ${e.file_path} (the real file is ${fitted.from.w}x${fitted.from.h}). Use ${e.file_path} and its real size in code, never the preview. Full quality: the user asks.`
    return { ...ran, context: [...prior, note] } as typeof ran
  }).catch(($, e, next) => next(e))
}
