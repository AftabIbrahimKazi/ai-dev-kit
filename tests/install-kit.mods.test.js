const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const mods = require('../skills/meta/install-kit.mods.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const CLI = path.join(__dirname, '..', 'skills', 'meta', 'install-kit.cli.js');
const LIB = path.join(__dirname, '..');
const FAKE = path.join(__dirname, 'fake-claude.cjs');
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CORE = 'pre-commit,pre-merge-gate,session-budget,debug-protocol,plan-first,skill-scope';
const STD = ['--standards', '--script-standard', 'ts', '--context-code', 'X1'];

function env(extra = {}) {
  const cfg = tmp('mcfg '), log = path.join(tmp('mlog '), 'log.txt');
  return { cfg, log, vars: { ...process.env, AI_DEV_KIT_HOME: tmp('mhome '), CLAUDE_CONFIG_DIR: cfg, AI_DEV_KIT_CLAUDE_BIN: FAKE, FAKE_CLAUDE_LOG: log, ...extra } };
}
const run = (args, e) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: e.vars });
const install = (root, skills, extra, e) => run(['install', '--library', LIB, '--root', root, '--tool', 'claude', '--skills', skills, '--signature', 'none', '--json', ...extra], e);
const installed = (e) => (fs.existsSync(e.log) ? fs.readFileSync(e.log, 'utf8') : '').split('\n').filter((l) => l.startsWith('plugin install ')).map((l) => l.split(' ')[2].split('@')[0]);
const json = (r) => JSON.parse(r.stdout);
const manifest = (root) => JSON.parse(fs.readFileSync(path.join(root, '.ai-dev-kit.json'), 'utf8'));

t('flag parser: recommended, all, none and a named list', () => {
  assert.deepStrictEqual(mods.parseModsFlag('recommended'), { kind: 'recommended' });
  assert.deepStrictEqual(mods.parseModsFlag('all'), { kind: 'all' });
  assert.deepStrictEqual(mods.parseModsFlag('none'), { kind: 'none' });
  assert.deepStrictEqual(mods.parseModsFlag('guard, eta-nudge'), { kind: 'list', names: ['guard', 'eta-nudge'] });
});

t('every mod folder has a row in the table, and every row has a folder', () => {
  const table = mods.loadModTable(path.join(LIB, 'skills', 'meta'));
  const folders = fs.readdirSync(path.join(LIB, 'mods'), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort();
  assert.deepStrictEqual(Object.keys(table).sort(), folders);
});

t('every skill a mod needs exists in the kit', () => {
  const table = mods.loadModTable(path.join(LIB, 'skills', 'meta'));
  const list = JSON.parse(spawnSync(process.execPath, [CLI, 'list', '--library', LIB, '--json'], { encoding: 'utf8' }).stdout);
  for (const [name, spec] of Object.entries(table)) for (const s of spec.needs?.skills || []) assert.ok(list[s], `${name} needs ${s}, which the catalog lacks`);
});

t('recommended installs only the mods whose skills and standards are really there', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, [...STD, '--mods', 'recommended'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(installed(e).sort(), ['debug-nudge', 'edit-check', 'eta-nudge', 'guard', 'marker-guard', 'output-compact', 'precommit-gate', 'standards-chain']);
  const m = manifest(root).mods.installed;
  assert.ok(m['guard'] && m['precommit-gate']);
});

t('recommended without standards leaves out standards-chain and marker-guard', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'recommended'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  const got = installed(e);
  assert.ok(!got.includes('standards-chain') && !got.includes('marker-guard'), got.join());
  assert.ok(got.includes('precommit-gate') && got.includes('guard'));
});

t('a named mod pulls in its skill and that skill is kept active, not archived', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'state-audit'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(installed(e), ['state-audit']);
  assert.deepStrictEqual(json(r).mods.pulled, ['implicit-state-audit']);
  const m = manifest(root);
  assert.ok(m.skills['implicit-state-audit'], 'the engine skill must stay active');
  assert.ok(!m.archived['implicit-state-audit']);
});

t('a named mod whose standards are missing is skipped with the fix, nothing installed', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'standards-chain'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(installed(e), []);
  const s = json(r).mods.skipped;
  assert.strictEqual(s[0].name, 'standards-chain');
  assert.match(s[0].reason, /--standards/);
});

t('an unknown mod name stops the install before anything is written', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'nope'], e);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /unknown mod nope/);
  assert.ok(!fs.existsSync(path.join(root, '.ai-dev-kit.json')));
});

t('--mods on a non-Claude tool is refused', () => {
  const e = env(), root = tmp('mroot ');
  const r = run(['install', '--library', LIB, '--root', root, '--tool', 'opencode', '--skills', 'handover', '--json', '--mods', 'guard'], e);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Claude Code mods/);
});

t('no --mods: nothing is installed, and the result and stderr name the mods that pair with the skills', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, STD, e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(installed(e), []);
  const offers = json(r).mods.offers;
  assert.ok(offers.includes('precommit-gate') && offers.includes('standards-chain') && offers.includes('guard'), offers.join());
  assert.match(r.stderr, /Mods that pair with what is installed here/);
});

t('prefilter-rank waits for Laya: the skill stays, the mod is skipped with the exact fix', () => {
  const e = env({ LAYA_HOME: tmp('nolaya ') }), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'prefilter-rank'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(installed(e), []);
  assert.match(json(r).mods.skipped[0].reason, /Laya is not set up/);
  assert.ok(manifest(root).skills['system1-prefilter']);
});

t('a flag-owned mod goes through its own flag: image-fit needs optimize-assets and is pulled with it', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'image-fit'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(json(r).mods.pulled, ['optimize-assets']);
  assert.deepStrictEqual(installed(e), ['image-fit']);
});

t('--mods-scope user is passed to claude', () => {
  const e = env(), root = tmp('mroot ');
  const r = install(root, CORE, ['--mods', 'guard', '--mods-scope', 'user'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(e.log, 'utf8'), /plugin install guard@ai-dev-kit-mods --scope user/);
});

t('mods command: installs for an existing project, and a mod without its skill is skipped with the install hint', () => {
  const e = env(), root = tmp('mroot ');
  assert.strictEqual(install(root, 'pre-commit', [], e).status, 0);
  const r = run(['mods', '--library', LIB, '--root', root, '--mods', 'precommit-gate,state-audit'], e);
  assert.strictEqual(r.status, 0, r.stderr);
  const res = json(r).mods;
  assert.deepStrictEqual(res.installed.map((m) => m.name), ['precommit-gate']);
  assert.strictEqual(res.skipped[0].name, 'state-audit');
  assert.match(res.skipped[0].reason, /install --skills implicit-state-audit/);
});

t('an enabled mod whose skill is gone is reported as a gap, on install and after uninstall', () => {
  const e = env(), root = tmp('mroot ');
  fs.writeFileSync(path.join(e.cfg, 'settings.json'), JSON.stringify({ enabledPlugins: { 'precommit-gate@ai-dev-kit-mods': true } }));
  const r = install(root, 'handover', [], e);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(json(r).mods.gaps[0].name, 'precommit-gate');
  assert.strictEqual(install(root, 'pre-commit', [], e).status, 0);
  const u = run(['uninstall', '--root', root, '--skills', 'pre-commit', '--json'], e);
  assert.strictEqual(u.status, 0, u.stderr);
  assert.strictEqual(json(u).modGaps[0].name, 'precommit-gate');
  assert.match(u.stderr, /precommit-gate is enabled but cannot work now/);
});

t('a second run with --mods does not install a mod that is already enabled', () => {
  const e = env(), root = tmp('mroot ');
  install(root, CORE, ['--mods', 'guard'], e);
  const first = installed(e).length;
  install(root, CORE, ['--mods', 'guard'], e);
  assert.strictEqual(installed(e).length, first);
});
