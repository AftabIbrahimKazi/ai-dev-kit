const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const lib = path.join(__dirname, '..');
const cli = path.join(lib, 'skills/meta/install-kit.cli.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'upd-'));
const env = { ...process.env, AI_DEV_KIT_HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'updh-')) };
const kit = (...a) => {
  const r = spawnSync(process.execPath, [cli, ...a, '--library', lib, '--root', root], { encoding: 'utf8', env });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
};

kit('install', '--tool', 'codex', '--skills', 'log-db');
const script = path.join(root, '.agents/skills/log-db/cli.js');
const fresh = fs.readFileSync(script, 'utf8');
fs.writeFileSync(script, 'stale');
const file = path.join(root, '.ai-dev-kit.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
manifest.archived = { 'opus-5-5': { dir: 'models', companions: [] } };
fs.writeFileSync(file, JSON.stringify(manifest));

const out = kit('update');
assert.strictEqual(fs.readFileSync(script, 'utf8'), fresh);
assert.ok(!out.includes('not found in library'), out);
assert.ok(!('opus-5-5' in JSON.parse(fs.readFileSync(file, 'utf8')).archived));

fs.rmSync(root, { recursive: true, force: true });
console.log('install-kit.update.test.js passed');
