const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROWS, best, table } = require('../skills/meta/skill-scope.kit.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const CLI = path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.kit.js');
const os = require('node:os');
const PROJ = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-proj-')); // the page lands in the project root, so the tests run from a scratch one
const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8', cwd: PROJ });
const COMMANDS = path.join(__dirname, '..', 'skills', 'commands');
// Skills the host also exposes as slash commands (/debug-protocol, /plan-first, /intent-capture): a skill file named like the command.
const SKILLS = new Set(fs.readdirSync(path.join(__dirname, '..', 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => fs.readdirSync(path.join(__dirname, '..', 'skills', d.name)).filter((f) => /^[a-z0-9-]+\.md$/.test(f)).map((f) => f.slice(0, -3))));

t('every command named in the table exists as a command file, or is a mod command', () => {
  const MOD_COMMANDS = new Set(['usage', 'context']); // Claude Code's own command, not a kit command file
  for (const r of ROWS) {
    for (const m of r.use.matchAll(/`\/([a-z][a-z0-9-]*)/g)) {
      if (MOD_COMMANDS.has(m[1])) continue;
      assert.ok(fs.existsSync(path.join(COMMANDS, m[1] + '.md')) || SKILLS.has(m[1]), `${r.situation}: /${m[1]} is neither a command file nor a skill`);
    }
  }
});

t('every row has keywords and a unique situation', () => {
  assert.ok(ROWS.every((r) => r.keys.length >= 3 && r.use && r.situation));
  assert.strictEqual(new Set(ROWS.map((r) => r.situation)).size, ROWS.length);
});

t('plain situations pick the right command', () => {
  const cases = [
    ['the site is slow to load', '/perf'],
    ['check the project against our standards', '/audit'],
    ['about to commit, are there secrets in the staged files', '/commit-check'],
    ['my build keeps failing and I do not know why', '/debug-protocol'],
    ['images are too heavy', '/optimize-assets'],
    ['start a new session and resume', '/pickup'],
    ['wrap up and hand over', '/wrap-up'],
    ['we hit merge conflicts after the rebase', '/resolve-conflicts'],
    ['map the attack surface for a security audit', '/audit security'],
    ['set up playwright tests', '/e2e'],
    ['turn the figma export into design docs', '/figma'],
    ['is this page responsive on a phone', '/responsive-check'],
  ];
  for (const [text, cmd] of cases) assert.ok(best(text) && best(text).use.includes(cmd), `${text} -> ${best(text) && best(text).use}`);
});

t('no match says so and links the table; no words links the table; --list prints the markdown table; bad flag exits 2', () => {
  assert.match(run('zzzz qqqq').stdout, /^No command matched that situation\. \[Kit commands:/);
  assert.match(run().stdout, /^\[Kit commands: \d+ commands, variants and examples\]\(file:\/\/\/.+kit\.html\)\r?\n$/);
  assert.ok(run('--list').stdout.includes(table()));
  assert.strictEqual(run('--wat').status, 2);
  assert.strictEqual(run('--json').status, 2, '--json is gone: an unknown flag exits 2');
});

// ---- detailed table: catalog, renderers, install filter, link ----
const kit = require('../skills/meta/skill-scope.kit.js');

t('every command file the kit ships is in the catalog, and every catalog file entry exists', () => {
  const files = fs.readdirSync(COMMANDS).filter((f) => f.endsWith('.md')).map((f) => '/' + f.slice(0, -3));
  const cat = new Set(kit.CATALOG.map((c) => c.cmd));
  for (const f of files) assert.ok(cat.has(f), f + ' has a command file but no catalog row');
  for (const c of kit.CATALOG) if (c.file) assert.ok(files.includes(c.cmd), c.cmd + ' is marked as a file but has none');
});

t('every catalog row has a purpose, at least one variant with its explanation, and an example', () => {
  for (const c of kit.CATALOG) {
    assert.ok(c.purpose && c.variants.length >= 1 && c.eg.length >= 1 && c.eg.length <= 2, c.cmd);
    assert.ok(c.variants.every(([v, d]) => v && d), c.cmd + ' has an empty variant or explanation');
    assert.ok(c.eg.every((e) => e.startsWith(c.cmd)), c.cmd + ' example must start with the command');
  }
  assert.strictEqual(new Set(kit.CATALOG.map((c) => c.cmd)).size, kit.CATALOG.length);
});

t('role names in the table come from roles.json', () => {
  const roles = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.roles.json'), 'utf8')).roles);
  const txt = kit.textTable(kit.CATALOG, 200);
  for (const r of roles) assert.ok(txt.includes(r), r + ' missing');
});

t('text table has the four headed columns and fits the width', () => {
  const txt = kit.textTable(kit.CATALOG, 140);
  const lines = txt.split('\n');
  assert.match(lines[0], /^command\s+\| variants\s+\| what each variant does\s+\| purpose/);
  assert.ok(lines.every((l) => l.length <= 140), 'a line is wider than 140');
  assert.ok(txt.includes('e.g. /perf --dist build'));
});

t('html page is self-contained, escapes markup, and has one row per variant', () => {
  const html = kit.htmlPage([{ cmd: '/x', purpose: 'a <b>&', variants: [['v1', 'd1'], ['<v2>', 'd2']], eg: ['/x "q"'] }]);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(!/https?:\/\/|<link|src=/.test(html), 'must not load anything from the network');
  assert.ok(html.includes('a &lt;b&gt;&amp;') && html.includes('&lt;v2&gt;') && html.includes('/x &quot;q&quot;'));
  assert.strictEqual((html.match(/<tr data-k/g) || []).length, 2);
  assert.ok(html.includes('rowspan="2"'));
});

t('install filter: no kit install shows everything; a lean install hides commands whose file is missing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-inst-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-home-'));
  try {
    assert.strictEqual(kit.installed(tmp, home).length, kit.CATALOG.length);
    fs.mkdirSync(path.join(tmp, '.claude', 'commands'), { recursive: true });
    for (const f of ['kit.md', 'perf.md']) fs.writeFileSync(path.join(tmp, '.claude', 'commands', f), 'x');
    const names = kit.installed(tmp, home).map((c) => c.cmd);
    assert.ok(names.includes('/kit') && names.includes('/perf') && names.includes('/debug-protocol'));
    assert.ok(!names.includes('/kaggle') && !names.includes('/e2e'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(home, { recursive: true, force: true }); }
});

t('link line: OSC 8 blue on a terminal, markdown link when piped', () => {
  const f = path.join(os.tmpdir(), 'a b', 'kit.html');
  const tty = kit.linkLine(f, 'Label', true);
  assert.ok(tty.startsWith('\x1b]8;;file:///') && tty.includes('\x1b[34;4mLabel') && tty.endsWith('\x1b]8;;\x07'));
  assert.match(kit.linkLine(f, 'Label', false), /^\[Label\]\(file:\/\/\/.+a%20b\/kit\.html\)$/);
});

t('the page is written and --text prints the table', () => {
  const html = run().stdout.match(/\((file:\/\/\/[^)]+)\)/)[1];
  const p = require('node:url').fileURLToPath(html);
  assert.ok(fs.readFileSync(p, 'utf8').includes('ai-dev-kit commands'));
  assert.match(run('--text').stdout, /^command\s+\| variants/);
});

// ---- the slash command: print nothing into the session, the page is the output ----
t('--quiet with no words prints nothing but still writes the page; with words it still prints the answer', () => {
  const env = { ...process.env, AI_DEV_KIT_NO_OPEN: '1' };
  const q = spawnSync(process.execPath, [CLI, '--open', '--quiet'], { encoding: 'utf8', env, cwd: PROJ });
  assert.strictEqual(q.status, 0);
  assert.strictEqual(q.stdout, '');
  const fresh = fs.statSync(path.join(PROJ, 'kit.html')).mtimeMs;
  assert.ok(Date.now() - fresh < 20000, 'the page was not rewritten');
  assert.match(spawnSync(process.execPath, [CLI, '--open', '--quiet', 'the site is slow'], { encoding: 'utf8', env, cwd: PROJ }).stdout, /^Best fit: `\/perf`/);
  assert.match(spawnSync(process.execPath, [CLI, '--open', '--quiet', 'zzzz qqqq'], { encoding: 'utf8', env, cwd: PROJ }).stdout, /^No command matched that situation\. \[Kit commands:/);
});

t('kit.md: silent script call, and the exact reply wording the measurements were run with', () => {
  const md = fs.readFileSync(path.join(COMMANDS, 'kit.md'), 'utf8');
  assert.ok(md.includes('kit.js --open --quiet $ARGUMENTS`'));
  assert.ok(md.includes('reply with the single word: done'), 'wording pinned: "Reply: done" alone made the model call the Skill tool');
  assert.ok(!/\[CX/.test(md), 'the marker comes from the standing rule, never from the command');
});

// ---- /kit role <name>: the table cut down to one job role ----
t('role filter: its own commands, its skills commands and the session commands, nothing else', () => {
  const f = kit.roleCommands('frontend');
  assert.strictEqual(f.label, 'Frontend');
  for (const c of [...kit.SESSION_COMMANDS, '/responsive-check']) assert.ok(f.commands.has(c), c);
  for (const c of ['/kaggle', '/e2e', '/version-bump', '/perf']) assert.ok(!f.commands.has(c), c + ' is not a frontend command');
  assert.ok(kit.roleCommands('Frontend'), 'role names are case-insensitive');
  assert.strictEqual(kit.roleCommands('nonsense'), null);
});

t('role filter: an including role gets the commands of the roles it includes', () => {
  const f = kit.roleCommands('fullstack').commands;
  assert.ok(f.has('/responsive-check') && f.has('/audit') && f.has('/debug-protocol') && f.has('/plan-first'));
});

t('role filter: every role in roles.json resolves, and every command it names exists in the catalog', () => {
  const roles = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.roles.json'), 'utf8')).roles;
  const cat = new Set(kit.CATALOG.map((c) => c.cmd));
  for (const [id, r] of Object.entries(roles)) {
    const got = kit.roleCommands(id);
    assert.ok(got, id);
    for (const c of got.commands) assert.ok(cat.has(c), `${id}: ${c} is not in the catalog`);
    for (const c of r.commands || []) assert.ok(cat.has(c), `${id}: roles.json names ${c}, which is not in the catalog`);
  }
  for (const [skill, cmds] of Object.entries(kit.SKILL_COMMANDS)) for (const c of cmds) assert.ok(cat.has(c), `${skill} maps to ${c}, which is not in the catalog`);
  for (const c of kit.SESSION_COMMANDS) assert.ok(cat.has(c), c);
});

t('cli: role lists the roles, role <name> filters the table, an unknown role exits 2', () => {
  const env = { ...process.env, AI_DEV_KIT_NO_OPEN: '1' };
  const go = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8', env, cwd: PROJ });
  assert.match(go('role').stdout, /^frontend {7}Frontend:/m);
  const txt = go('role', 'frontend', '--text').stdout;
  assert.match(txt, /^Commands for Frontend: \d+ commands/);
  assert.ok(txt.includes('/responsive-check') && !txt.includes('/kaggle'));
  const link = go('--open', '--quiet', 'role', 'devops');
  assert.match(link.stdout, /^\[Commands for DevOps: \d+ commands, variants and examples\]\(file:\/\/\/.+kit-devops\.html\)\r?\n$/);
  assert.ok(fs.readFileSync(require('node:url').fileURLToPath(link.stdout.match(/\((file:\/\/\/[^)]+)\)/)[1]), 'utf8').includes('<h1>Commands for DevOps</h1>'));
  const bad = go('role', 'nonsense');
  assert.strictEqual(bad.status, 2);
  assert.match(bad.stderr, /unknown role "nonsense"/);
});

t('the page goes in the project root, is rewritten each time, and a foreign kit.html is never overwritten', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-root-'));
  fs.writeFileSync(path.join(root, '.ai-dev-kit.json'), '{}');
  fs.mkdirSync(path.join(root, 'src', 'deep'), { recursive: true });
  const go = () => spawnSync(process.execPath, [CLI, '--quiet'], { encoding: 'utf8', cwd: path.join(root, 'src', 'deep'), env: { ...process.env, AI_DEV_KIT_NO_OPEN: '1' } });
  go();
  const p = path.join(root, 'kit.html');
  assert.ok(fs.readFileSync(p, 'utf8').includes('ai-dev-kit generated'), 'written in the root, not the cwd');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8') + '<!-- zq9x -->');
  go();
  assert.ok(!fs.readFileSync(p, 'utf8').includes('zq9x'), 'rewritten on the next run');
  fs.writeFileSync(p, '<html>my own page</html>');
  go();
  assert.strictEqual(fs.readFileSync(p, 'utf8'), '<html>my own page</html>');
  assert.ok(fs.existsSync(path.join(root, 'kit.ai-dev-kit.html')));
});
