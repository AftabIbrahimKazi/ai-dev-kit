const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const LIB = path.resolve(__dirname, '..');
const CLI = path.join(LIB, 'skills', 'meta', 'install-kit.cli.js');
const { configuredKeys, backendsLine } = require('../skills/meta/skill-scope.backends-line.js');

assert.deepStrictEqual([...configuredKeys({}, 'A_KEY=\nB_KEY=x\nexport C_KEY="y"\n# D_KEY=z')], ['B_KEY', 'C_KEY']);
assert.strictEqual(backendsLine(new Set(), ['test-run'], []), '');
assert.ok(backendsLine(new Set(['UNIFIED_API_KEY']), ['test-run'], ['web-search']).includes('/archive restore web-search'));

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-'));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-home-'));
const env = { ...process.env, AI_DEV_KIT_HOME: home, UNIFIED_API_KEY: 'x' };
const run = (args) => spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8' });

const installed = run([CLI, 'install', '--library', LIB, '--root', root, '--tool', 'antigravity', '--skills', 'skill-scope,test-run']);
assert.strictEqual(installed.status, 0, installed.stderr);
assert.ok(fs.existsSync(path.join(root, '.agents', 'skills', 'test-run', 'SKILL.md')));
const hooks = JSON.parse(fs.readFileSync(path.join(root, '.agents', 'hooks.json'), 'utf8'));
const command = hooks['ai-dev-kit-backends'].SessionStart[0].command;
const reply = JSON.parse(run(command.split(' ').slice(1)).stdout);
assert.ok(reply.injectSteps[0].systemMessage.systemMessage.includes('test-run'));

const commandSkill = path.join(root, '.agents', 'skills', 'test', 'SKILL.md');
const text = fs.readFileSync(commandSkill, 'utf8');
assert.ok(text.startsWith('---\nname: test\ndescription: '));
assert.ok(!text.includes('!`') && !text.includes('{{'));
assert.ok(fs.existsSync(path.join(root, '.agents', 'skills', 'test', 'agents', 'openai.yaml')));
assert.strictEqual(run([CLI, 'update', '--library', LIB, '--root', root]).status, 0);
assert.strictEqual(fs.readFileSync(commandSkill, 'utf8'), text);

const bad = [];
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return walk(p);
  if (!p.endsWith('.md')) return;
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(p, 'utf8'));
  if (front && /^description: [^"'>|\r\n].*(: | #)/m.test(front[1])) bad.push(path.relative(LIB, p));
});
walk(path.join(LIB, 'skills'));
assert.deepStrictEqual(bad, [], 'descriptions a strict YAML reader rejects');

fs.rmSync(root, { recursive: true, force: true });
fs.rmSync(home, { recursive: true, force: true });
console.log('antigravity.test.js passed');
