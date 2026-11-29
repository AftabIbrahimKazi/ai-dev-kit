const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const hook = require('../skills/meta/skill-scope.hook.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const CLI = path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.hook.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kit-hook-'));
const fire = (cwd, prompt) => spawnSync(process.execPath, [CLI], { input: JSON.stringify({ prompt, cwd }), encoding: 'utf8' });

t('read-only help forms are routed', () => {
  const cases = [['/kit', 'kit.js'], ['/kit the site is slow', 'kit.js'], ['/kit --text', 'kit.js'], ['/role', 'role.js'], ['/archive list', 'auto.js'], ['/untrack list', 'hide.js'], ['/githooks', 'install-hook.js'], ['/api-mode', 'api-mode.js'], ['/api-mode --doctor', 'api-mode.js'], ['/perf --dist build', 'auto.js'], ['  /KIT  ', 'kit.js']];
  for (const [p, f] of cases) assert.strictEqual(hook.route(p) && hook.route(p).file, f, p);
});

t('state-changing forms and everything else reach the model', () => {
  for (const p of ['/role frontend', '/archive', '/archive restore seo', '/archive seo', '/untrack hide dist', '/untrack show a', '/githooks install', '/api-mode free', '/api-mode claude', '/next tsk-note x', '/commit-check', '/pickup', '/audit', '/kitchen sink', 'kit', 'please run /kit', '', '/'])
    assert.strictEqual(hook.route(p), null, p);
  assert.deepStrictEqual(hook.route('/kit role frontend').args, ['role', 'frontend']); // filtering the table is read-only
});

t('/kit: blocks with the link, files the output, and keeps it out of git status', () => {
  const cwd = tmp();
  try {
    fs.mkdirSync(path.join(cwd, '.git', 'info'), { recursive: true });
    const r = fire(cwd, '/kit');
    assert.strictEqual(r.status, 0);
    const j = JSON.parse(r.stdout);
    assert.strictEqual(j.decision, 'block');
    assert.match(j.reason, /^\[Kit commands: \d+ commands, variants and examples\]\(file:\/\/\/.+kit\.html\)$/);
    const files = fs.readdirSync(path.join(cwd, '.ai-dev-kit', 'outbox'));
    assert.strictEqual(files.length, 1);
    assert.match(files[0], /-kit\.json$/);
    const filed = JSON.parse(fs.readFileSync(path.join(cwd, '.ai-dev-kit', 'outbox', files[0]), 'utf8'));
    assert.strictEqual(filed.command, '/kit');
    assert.ok(filed.output.includes('Kit commands'));
    assert.ok(fs.readFileSync(path.join(cwd, '.git', 'info', 'exclude'), 'utf8').includes('.ai-dev-kit/'));
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

t('short output goes whole into the message; long output gives its first line and the file path', () => {
  const cwd = tmp();
  try {
    const short = hook.handle('/role', cwd);
    assert.ok(short, 'role list should run');
    const long = hook.handle('/kit --text', cwd);
    assert.ok(long.reason.includes('chars; full output:') && long.reason.includes(long.file));
    assert.ok(long.reason.length < 500);
    assert.ok(fs.readFileSync(long.file, 'utf8').includes('what each variant does'));
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

t('fails open: a missing script, a plain prompt, or bad stdin print nothing and exit 0', () => {
  const cwd = tmp();
  const empty = tmp();
  try {
    assert.strictEqual(hook.handle('/kit', cwd, empty), null); // no scripts next to the hook
    assert.strictEqual(fire(cwd, 'fix the header').stdout, '');
    assert.strictEqual(fire(cwd, '/role frontend').stdout, '');
    const bad = spawnSync(process.execPath, [CLI], { input: 'not json', encoding: 'utf8' });
    assert.strictEqual(bad.status, 0);
    assert.strictEqual(bad.stdout, '');
    assert.ok(!fs.existsSync(path.join(cwd, '.ai-dev-kit')), 'nothing is filed for a prompt that is let through');
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); fs.rmSync(empty, { recursive: true, force: true }); }
});

t('a script that exits non-zero lets the prompt through and files nothing', () => {
  const cwd = tmp();
  const fake = tmp();
  try {
    fs.writeFileSync(path.join(fake, 'kit.js'), 'console.log("partial"); process.exit(1);');
    fs.mkdirSync(path.join(fake, 'skill-scope'));
    assert.strictEqual(hook.handle('/kit', cwd, fake), null);
    assert.ok(!fs.existsSync(path.join(cwd, '.ai-dev-kit')));
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); fs.rmSync(fake, { recursive: true, force: true }); }
});
