const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { plan, migrate, kitServerNames } = require('../skills/meta/install-kit.mcpscope.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const LIB = path.join(__dirname, '..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mcps-'));
const SECRET = 'sk-live-THIS-MUST-NEVER-BE-COPIED';
const userHome = () => {
  const home = tmp();
  fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({
    mcpServers: {
      stitch: { type: 'http', url: 'https://stitch.example/mcp', headers: { 'X-Goog-Api-Key': SECRET } },
      'local-vision': { type: 'stdio', command: 'node', args: ['/g/local-vision.js', 'mcp'], env: { HF_TOKEN: '${HF_TOKEN}' } },
      'image-gen': { type: 'stdio', command: 'node', args: ['/g/image-gen.js'], env: { CF_KEY: SECRET } },
      mine: { type: 'stdio', command: 'my-own-server' },
    },
  }));
  return home;
};

t('the kit server names come from the library, and plan sees only those at user level', () => {
  const names = kitServerNames(LIB);
  for (const n of ['stitch', 'local-vision', 'image-gen', 'prefilter']) assert.ok(names.includes(n), n);
  const p = plan(tmp(), LIB, userHome());
  assert.deepStrictEqual(p.userLevel.sort(), ['image-gen', 'local-vision', 'stitch']);
  assert.ok(!p.userLevel.includes('mine'), 'a server the kit does not own is never planned');
});

t('a dry run writes and removes nothing', () => {
  const root = tmp(); const removed = [];
  const r = migrate(root, LIB, { apply: false, remove: (n) => { removed.push(n); return true; }, home: userHome() });
  assert.strictEqual(r.applied, false);
  assert.ok(!fs.existsSync(path.join(root, '.mcp.json')));
  assert.deepStrictEqual(removed, []);
});

t('apply writes the project file, copies no secret, and removes only the kit servers from user scope', () => {
  const root = tmp(); const removed = [];
  const r = migrate(root, LIB, { apply: true, remove: (n) => { removed.push(n); return true; }, home: userHome() });
  const text = fs.readFileSync(path.join(root, '.mcp.json'), 'utf8');
  assert.ok(!text.includes(SECRET), 'a literal key reached the project file');
  const j = JSON.parse(text).mcpServers;
  assert.deepStrictEqual(Object.keys(j).sort(), ['image-gen', 'local-vision', 'stitch']);
  assert.strictEqual(j.stitch.headers['X-Goog-Api-Key'], '${X_GOOG_API_KEY}');
  assert.strictEqual(j['image-gen'].env.CF_KEY, '${CF_KEY}');
  assert.strictEqual(j['local-vision'].env.HF_TOKEN, '${HF_TOKEN}', 'an existing ${VAR} reference stays');
  assert.deepStrictEqual(removed.sort(), ['image-gen', 'local-vision', 'stitch']);
  assert.ok(r.needEnv.includes('CF_KEY') && r.needEnv.includes('X_GOOG_API_KEY') && !r.needEnv.includes('HF_TOKEN'));
  assert.ok(r.notes.some((n) => /other projects/.test(n)));
});

t('an entry already in the project is kept; other project servers stay; a failed removal is reported', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, '.mcp.json'), JSON.stringify({ mcpServers: { stitch: { type: 'http', url: 'https://mine' }, other: { command: 'x' } } }));
  const r = migrate(root, LIB, { apply: true, remove: (n) => n !== 'image-gen', home: userHome() });
  const j = JSON.parse(fs.readFileSync(path.join(root, '.mcp.json'), 'utf8')).mcpServers;
  assert.strictEqual(j.stitch.url, 'https://mine');
  assert.ok(j.other && j['local-vision']);
  assert.deepStrictEqual(r.failed, ['image-gen']);
  assert.ok(r.notes.some((n) => /claude mcp remove/.test(n)));
});

t('with nothing at user level there is nothing to do', () => {
  const home = tmp(); fs.writeFileSync(path.join(home, '.claude.json'), '{}');
  const r = migrate(tmp(), LIB, { apply: true, remove: () => true, home });
  assert.strictEqual(r.applied, false);
  assert.ok(r.notes[0].includes('nothing to move'));
});

t('the CLI command plans by default and refuses a bad --mcp-scope value', () => {
  const home = userHome(); const root = tmp();
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const cli = path.join(LIB, 'skills', 'meta', 'install-kit.cli.js');
  const r = spawnSync(process.execPath, [cli, 'mcp-scope', '--root', root, '--library', LIB], { env, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.strictEqual(out.applied, false);
  assert.ok(out.userLevel.includes('stitch'));
  assert.ok(!fs.existsSync(path.join(root, '.mcp.json')));
  const bad = spawnSync(process.execPath, [cli, 'install', '--mcp-scope', 'maybe'], { env, encoding: 'utf8' });
  assert.strictEqual(bad.status, 2);
});

const { register, readCatalog, catalogFile } = require('../skills/meta/install-kit.mcpscope.js');
t('moving servers saves them to the global list (secrets scrubbed) and registers nothing globally', () => {
  const home = userHome(); const root = tmp();
  migrate(root, LIB, { apply: true, remove: () => true, home });
  const cat = readCatalog(home);
  assert.deepStrictEqual(Object.keys(cat).sort(), ['image-gen', 'local-vision', 'stitch']);
  assert.ok(!fs.readFileSync(catalogFile(home), 'utf8').includes(SECRET), 'a key reached the global list');
  assert.ok(fs.existsSync(catalogFile(home)) && !catalogFile(home).endsWith('.claude.json'), 'the list is its own file, not a registration');
});
t('another project registers only what it picks from the list, and nothing is removed', () => {
  const home = userHome(); migrate(tmp(), LIB, { apply: true, remove: () => true, home });
  fs.writeFileSync(path.join(home, '.claude.json'), '{}'); // user scope is now empty
  const other = tmp();
  const r = register(other, LIB, ['stitch'], home);
  const j = JSON.parse(fs.readFileSync(path.join(other, '.mcp.json'), 'utf8')).mcpServers;
  assert.deepStrictEqual(Object.keys(j), ['stitch']);
  assert.strictEqual(j.stitch.headers['X-Goog-Api-Key'], '${X_GOOG_API_KEY}');
  assert.ok(r.applied && r.failed.length === 0);
  assert.deepStrictEqual(plan(other, LIB, home).listed.sort(), ['image-gen', 'local-vision']); // what is still on offer
});
t('a name that is not in the list is reported, not invented', () => {
  const r = register(tmp(), LIB, ['nope'], userHome());
  assert.deepStrictEqual(r.failed, ['nope']);
  assert.ok(r.notes[0].includes('not in the list'));
});


const listHome = (script) => {
  const home = tmp();
  fs.mkdirSync(path.join(home, '.ai-dev-kit', 'mcp'), { recursive: true });
  fs.writeFileSync(path.join(home, '.ai-dev-kit', 'mcp', 'servers.json'), JSON.stringify({ servers: { prefilter: { type: 'stdio', command: 'node', args: [path.join(home, '.ai-dev-kit', 'mcp', script)] } } }));
  return home;
};

t('register installs the prefilter files the entry points at, then registers it', () => {
  const home = listHome('prefilter.js'); const root = tmp();
  const r = register(root, LIB, ['prefilter'], home);
  for (const f of ['prefilter.js', 'ladder.js', 'laya-ctl.js']) assert.ok(fs.existsSync(path.join(home, '.ai-dev-kit', 'mcp', f)), f);
  assert.deepStrictEqual(r.failed, []);
  assert.ok(JSON.parse(fs.readFileSync(path.join(root, '.mcp.json'), 'utf8')).mcpServers.prefilter);
});

t('register never overwrites a file already in the global mcp folder', () => {
  const home = listHome('prefilter.js'); const f = path.join(home, '.ai-dev-kit', 'mcp', 'prefilter.js');
  fs.writeFileSync(f, '// mine');
  register(tmp(), LIB, ['prefilter'], home);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), '// mine');
});

t('register skips a server whose global script is missing and the kit has no copy of', () => {
  const home = listHome('nothere.js'); const root = tmp();
  const r = register(root, LIB, ['prefilter'], home);
  assert.deepStrictEqual(r.failed, ['prefilter']);
  assert.ok(!fs.existsSync(path.join(root, '.mcp.json')));
});
