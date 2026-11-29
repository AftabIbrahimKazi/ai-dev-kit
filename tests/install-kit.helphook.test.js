const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const LIB = path.join(__dirname, '..');
const CLI = path.join(LIB, 'skills', 'meta', 'install-kit.cli.js');
const HOOK_CMD = 'test -f .claude/skills/skill-scope/hook.js && node .claude/skills/skill-scope/hook.js || true';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kit-helphook-'));
const cli = (root, ...a) => spawnSync(process.execPath, [CLI, ...a, '--library', LIB, '--root', root], { encoding: 'utf8' });
const entries = (root) => { try { return (JSON.parse(fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8')).hooks || {}).UserPromptSubmit || []; } catch { return []; } };
const count = (root) => entries(root).filter((e) => (e.hooks || []).some((h) => h.command === HOOK_CMD)).length;

t('the hook entry is a core block in hooks-enforcement.md', () => {
  const md = fs.readFileSync(path.join(LIB, 'skills', 'models', 'claude', 'hooks-enforcement.md'), 'utf8').split('\r\n').join('\n');
  assert.ok(md.includes('<!-- hook:core -->\n```json\n{\n  "hooks": {\n    "UserPromptSubmit": [\n      { "hooks": [{ "type": "command", "command": "' + HOOK_CMD + '" }] }'));
  assert.match(md, /reads the five `<!-- hook:core -->`/);
});

t('installing skill-scope on Claude adds the hook with no question, once, and update does not duplicate it', () => {
  const root = tmp();
  try {
    const r = cli(root, 'install', '--tool', 'claude', '--skills', 'skill-scope', '--yes');
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(count(root), 1);
    cli(root, 'update', '--all');
    cli(root, 'update', '--all');
    assert.strictEqual(count(root), 1);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

t('other hooks in settings.json are kept, and other tools get no hook', () => {
  const root = tmp();
  const other = tmp();
  try {
    fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude', 'settings.json'), JSON.stringify({ model: 'x', hooks: { UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } }));
    cli(root, 'install', '--tool', 'claude', '--skills', 'skill-scope', '--yes');
    const s = JSON.parse(fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8'));
    assert.strictEqual(s.model, 'x');
    assert.ok(entries(root).some((e) => e.hooks[0].command === 'echo mine'));
    assert.strictEqual(count(root), 1);
    cli(other, 'install', '--tool', 'opencode', '--skills', 'skill-scope', '--yes');
    assert.ok(!fs.existsSync(path.join(other, '.claude', 'settings.json')));
  } finally { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(other, { recursive: true, force: true }); }
});

t('an unreadable settings.json is left alone and the install still succeeds', () => {
  const root = tmp();
  try {
    fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude', 'settings.json'), '{ not json');
    const r = cli(root, 'install', '--tool', 'claude', '--skills', 'skill-scope', '--yes');
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8'), '{ not json');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

t('the registered command answers /kit with a block, and passes a normal prompt through silently', () => {
  const root = tmp();
  try {
    cli(root, 'install', '--tool', 'claude', '--skills', 'skill-scope', '--yes');
    const run = (prompt) => spawnSync(HOOK_CMD, { cwd: root, shell: true, input: JSON.stringify({ prompt, cwd: root }), encoding: 'utf8', env: { ...process.env, AI_DEV_KIT_NO_OPEN: '1' } });
    const k = run('/kit');
    assert.strictEqual(k.status, 0, k.stderr);
    assert.strictEqual(JSON.parse(k.stdout).decision, 'block');
    assert.strictEqual(run('fix the header').stdout, '');
    assert.strictEqual(run('/role frontend').stdout, '');
    fs.rmSync(path.join(root, '.claude', 'skills', 'skill-scope', 'hook.js'));
    const gone = run('/kit');
    assert.strictEqual(gone.status, 0);
    assert.strictEqual(gone.stdout, '', 'without the script the hook is a silent no-op');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
