import { expect, test } from 'claude-code/testing'

const norm = (p: string) => p.split(String.fromCharCode(92)).join('/')
const fitted = { changed: true, path: '/tmp/ai-dev-kit-fit/shot-abc.png', from: { w: 1440, h: 900 }, to: { w: 1030, h: 644 }, tokensBefore: 1533, tokensAfter: 884, reason: 'text' }

function world(on: any, opts: { engine?: boolean; exit?: number; out?: any; throwRun?: boolean } = {}) {
  const runs: string[][] = []
  const reads: string[] = []
  on('env.get', () => ({ value: undefined }))
  on('fs.exists', (_$: any, e: any) => ({ value: norm(e.path).endsWith('optimize-assets/fit.js') && opts.engine !== false }))
  on('process.run', (_$: any, e: any) => {
    runs.push([...e.argv])
    if (opts.throwRun) return { deny: 'cannot start' }
    return { value: { exitCode: opts.exit ?? 0, stdout: JSON.stringify(opts.out ?? fitted) + '\n', stderr: '' } }
  })
  on('tool.call', (_$: any, e: any) => { reads.push(e.file_path); return { result: 'img', text: 'img' } })
  on('prompt.submit', (_$: any, e: any) => ({ text: e.text }))
  return { runs, reads }
}
const read = ($: any, file = 'shots/home.png') => $.tool.call({ tool: 'Read', file_path: file })

test('an image read is redirected to the fitted copy, with one short note', async ($, on) => {
  const w = world(on)
  const r = await read($)
  expect(w.reads[0]).toBe(fitted.path)
  expect(r.context.length).toBe(1)
  expect(r.context[0]).toContain('1030x644')
  expect(r.context[0]).toContain('shots/home.png')
  expect(r.context[0]).toContain('1440x900')
  expect(r.context[0]).not.toContain('ai-dev-kit-fit')
})

test('non-image files never start a process', async ($, on) => {
  const w = world(on)
  for (const f of ['src/a.ts', 'README.md', 'logo.svg', 'doc.pdf']) await read($, f)
  expect(w.runs.length).toBe(0)
  expect(w.reads.length).toBe(4)
})

test('a fitted copy is not fitted again', async ($, on) => {
  const w = world(on)
  await read($, '/tmp/ai-dev-kit-fit/shot-abc.png')
  expect(w.runs.length).toBe(0)
})

test('nothing gained: the original is read, no note', async ($, on) => {
  const w = world(on, { out: { changed: false, path: 'shots/home.png', reason: 'already-small' } })
  const r = await read($)
  expect(w.reads[0]).toBe('shots/home.png')
  expect(r.context).toBeUndefined()
})

test('a full-quality prompt passes the read through for that turn, the next prompt restores fitting', async ($, on) => {
  const w = world(on)
  await $.prompt.submit({ text: 'read shots/home.png at full quality and check the footer' })
  await read($)
  expect(w.runs.length).toBe(0)
  expect(w.reads[0]).toBe('shots/home.png')
  await $.prompt.submit({ text: 'now look at the header' })
  await read($)
  expect(w.runs.length).toBe(1)
})

for (const p of ['original resolution please', 'use the full-resolution image', "don't shrink it", 'without downscaling', 'uncompressed', 'pixel perfect']) {
  test('asking for the original is recognised: ' + p, async ($, on) => {
    const w = world(on)
    await $.prompt.submit({ text: p })
    await read($)
    expect(w.runs.length).toBe(0)
  })
}

test('no engine installed: the read goes through untouched', async ($, on) => {
  const w = world(on, { engine: false })
  const r = await read($)
  expect(w.runs.length).toBe(0)
  expect(w.reads[0]).toBe('shots/home.png')
  expect(r.context).toBeUndefined()
})

for (const [name, o] of [['exits non-zero', { exit: 1 }], ['cannot start', { throwRun: true }], ['prints garbage', { out: 'not an object' }]] as const) {
  test('an engine that ' + name + ' never blocks the read', async ($, on) => {
    const w = world(on, o as any)
    const r = await read($)
    expect(w.reads[0]).toBe('shots/home.png')
    expect(r.deny).toBeUndefined()
  })
}

test('a tall capture whose text is too small gets one warning per file', async ($, on) => {
  world(on, { out: { changed: false, path: 'tall.png', from: { w: 1280, h: 9000 }, reason: 'no-gain', detailLimited: true } })
  const a = await read($, 'tall.png')
  const b = await read($, 'tall.png')
  expect(a.context.length).toBe(1)
  expect(a.context[0]).toContain('small text')
  expect(b.context).toBeUndefined()
})
