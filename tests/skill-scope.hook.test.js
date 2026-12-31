const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
process.env.KIT_LAYA_AUTOSTART = '0';
process.env.LAYA_PORT = '1';
const hook = require('../skills/meta/skill-scope.hook.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const CLI = path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.hook.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kit-hook-'));
const fire = (cwd, prompt) => spawnSync(process.execPath, [CLI], { input: JSON.stringify({ prompt, cwd }), encoding: 'utf8' });

t('a matching archived skill is named once per session and nothing moves', () => {
  const cwd = tmp();
  try {
    const dir = path.join(cwd, '.claude', 'archived-skills', 'optimize-assets');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), 'x');
    const say = (prompt) => spawnSync(process.execPath, [CLI], { input: JSON.stringify({ prompt, cwd, session_id: 's1' }), encoding: 'utf8' }).stdout;
    assert.strictEqual(say('fix the typo in the image caption'), '');
    const j = JSON.parse(say('compress these images'));
    assert.match(j.hookSpecificOutput.additionalContext, /\.claude\/archived-skills\/optimize-assets\/SKILL\.md/);
    assert.strictEqual(say('compress these images'), '');
    assert.ok(fs.existsSync(path.join(dir, 'SKILL.md')));
    assert.ok(!fs.existsSync(path.join(cwd, '.claude', 'skills')));
    assert.ok(!fs.existsSync(path.join(cwd, '.ai-dev-kit.json')));
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

t('the pick is checked: top 3 of the script, sure only when both agree', () => {
  const { choose } = require('../skills/meta/skill-scope.suggest.js');
  const hits = ['a', 'b', 'c', 'd'].map((name, i) => ({ name, plain: name, score: 20 - i }));
  assert.deepStrictEqual([choose(hits, { a: 0.9 }).hit.name, choose(hits, { a: 0.9 }).sure], ['a', true]);
  assert.deepStrictEqual([choose(hits, { c: 0.9 }).hit.name, choose(hits, { c: 0.9 }).sure], ['c', false]);
  assert.strictEqual(choose(hits, { d: 0.9 }), null);
  assert.strictEqual(choose(hits, { a: 0.1 }), null);
  assert.strictEqual(choose(hits, null).sure, false);
});

t('read-only help forms are routed', () => {
  const cases = [['/kit', 'kit.js'], ['/kit the site is slow', 'kit.js'], ['/kit --text', 'kit.js'], ['/role', 'role.js'], ['/archive list', 'auto.js'], ['/archive active', 'auto.js'], ['/archive archived', 'auto.js'], ['/untrack list', 'hide.js'], ['/githooks', 'install-hook.js'], ['/api-mode', 'api-mode.js'], ['/api-mode --doctor', 'api-mode.js'], ['/perf --dist build', 'auto.js'], ['  /KIT  ', 'kit.js'], ['/ctx status', 'layout.js'], ['/ctx detect', 'layout.js'], ['/diagram detect', 'cli.js'], ['/diagram check s.json', 'cli.js'], ['/e2e', 'auto.js'], ['/e2e status', 'auto.js'], ['/e2e drivers', 'auto.js'], ['/optimize-assets tools', 'auto.js'], ['/optimize-assets refs a', 'auto.js'], ['/responsive-check --detect http://x', 'auto.js'], ['/kaggle status', 'cli.js'], ['/kaggle usage', 'cli.js'], ['/commit-check', 'check.js'], ['/test', 'cli.js'], ['/test login', 'cli.js']];
  for (const [p, f] of cases) assert.strictEqual(hook.route(p) && hook.route(p).file, f, p);
});

t('state-changing forms and everything else reach the model', () => {
  for (const p of ['/role frontend', '/archive', '/archive restore seo', '/archive seo', '/untrack hide dist', '/untrack show a', '/githooks install', '/api-mode free', '/api-mode claude', '/next tsk-note x', '/pickup', '/ctx', '/ctx init', '/ctx analyze', '/diagram build x.json', '/e2e init', '/e2e run', '/optimize-assets convert a.png', '/responsive-check http://x', '/kaggle run plan.md', '/commit-check --message "fix: x"', '/test "a b"', '/audit', '/kitchen sink', 'kit', 'please run /kit', '', '/'])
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

t('/commit-check keeps the script flags and the typed words', () => {
  assert.deepStrictEqual(hook.route('/commit-check --message x').args, ['--staged', '--no-fail', '--verdict', '--version-check', '--message', 'x']);
});

t('/test: a passing run is shown by the hook; a failing run and a delegate request go on to the model', () => {
  const cwd = tmp();
  const fake = tmp();
  try {
    fs.mkdirSync(path.join(fake, 'test-run')); const here = path.join(fake, 'skill-scope'); fs.mkdirSync(here);
    const cli = path.join(fake, 'test-run', 'cli.js');
    fs.writeFileSync(cli, 'console.log("12 passed");');
    const ok = hook.handle('/test', cwd, here);
    assert.ok(ok && ok.reason.includes('12 passed'), 'a pass is answered by the hook');
    fs.writeFileSync(cli, 'console.log("2 failed"); process.exit(1);');
    assert.strictEqual(hook.handle('/test', cwd, here), null, 'a failure reaches the model');
    fs.writeFileSync(cli, 'console.log("DELEGATE to ONE Claude subagent with model=haiku");');
    assert.strictEqual(hook.handle('/test', cwd, here), null, 'a delegate request reaches the model');
    fs.writeFileSync(cli, 'console.log("NEEDS APPROVAL before any agent starts");');
    assert.strictEqual(hook.handle('/test', cwd, here), null, 'an approval request reaches the model');
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); fs.rmSync(fake, { recursive: true, force: true }); }
});

t('a script command routed through auto.js run runs the named skill script (fake layout)', () => {
  const cwd = tmp();
  const fake = tmp();
  try {
    fs.mkdirSync(path.join(fake, 'skill-scope')); const here = path.join(fake, 'skill-scope');
    fs.writeFileSync(path.join(here, 'auto.js'), 'console.log("args:" + process.argv.slice(2).join(" "));');
    fs.mkdirSync(path.join(fake, 'kaggle'));
    fs.writeFileSync(path.join(fake, 'kaggle', 'cli.js'), 'console.log("kaggle " + process.argv.slice(2).join(" "));');
    assert.strictEqual(hook.handle('/e2e drivers', cwd, here).reason, 'args:run e2e-scaffold init.js drivers');
    assert.strictEqual(hook.handle('/optimize-assets tools', cwd, here).reason, 'args:run optimize-assets convert.js tools');
    assert.strictEqual(hook.handle('/kaggle status', cwd, here).reason, 'kaggle status');
    assert.strictEqual(hook.handle('/ctx status', cwd, here), null, 'a missing script fails open');
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); fs.rmSync(fake, { recursive: true, force: true }); }
});

t('/diagram: exit 1 with output is the answer ("nothing recognised"), other failures still reach the model', () => {
  const cwd = tmp();
  const fake = tmp();
  try {
    const here = path.join(fake, 'skill-scope'); fs.mkdirSync(here);
    fs.mkdirSync(path.join(fake, 'diagram'));
    const cli = path.join(fake, 'diagram', 'cli.js');
    fs.writeFileSync(cli, 'console.log("nothing recognised"); process.exit(1);');
    assert.ok(hook.handle('/diagram detect', cwd, here).reason.includes('nothing recognised'));
    fs.writeFileSync(cli, 'console.log("crash"); process.exit(2);');
    assert.strictEqual(hook.handle('/diagram detect', cwd, here), null);
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); fs.rmSync(fake, { recursive: true, force: true }); }
});
