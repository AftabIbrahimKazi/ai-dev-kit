const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const LIB = path.resolve(__dirname, '..');
const INSTALL = path.join(LIB, 'skills', 'meta', 'install-kit.cli.js');
const ROOTS = { claude: '.claude/skills', opencode: '.opencode/skills', codex: '.agents/skills', antigravity: '.agents/skills' };

for (const [tool, skills] of Object.entries(ROOTS)) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `logdb-${tool}-`));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'logdb-home-'));
  const env = { ...process.env, AI_DEV_KIT_HOME: home };
  const fake = path.join(home, 'claude.js');
  fs.writeFileSync(fake, "require('fs').writeFileSync('claude-args.json', JSON.stringify(process.argv.slice(2)))");
  env.AI_DEV_KIT_CLAUDE_BIN = fake;
  env.CLAUDE_CONFIG_DIR = home;
  const node = (args) => spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8' });

  const installed = node([INSTALL, 'install', '--library', LIB, '--root', root, '--tool', tool, '--skills', 'log-db']);
  assert.strictEqual(installed.status, 0, installed.stderr);
  const cli = path.join(root, skills, 'log-db', 'cli.js');

  fs.writeFileSync(path.join(root, 'gen.js'), "for (let i = 1; i <= 500; i++) console.log(i === 250 ? 'ERROR db connection refused' : 'ok line ' + i); process.exit(3);");
  const run = node([cli, 'run', 'node gen.js']);
  assert.strictEqual(run.status, 3, run.stdout);
  assert.ok(run.stdout.includes('500 lines, 1 error lines'), run.stdout);
  assert.ok(run.stdout.length < 1000);
  assert.ok(node([cli, 'search', '1', 'refused']).stdout.startsWith('250\t'));
  assert.ok(node([cli, 'errors', '1']).stdout.startsWith('250\t'));
  assert.strictEqual(node([cli, 'lines', '1', '2-3']).stdout, '2\tok line 2\n3\tok line 3\n');
  assert.ok(node([cli, 'sql', 'select text from lines']).stdout.includes('more rows not shown'));
  assert.strictEqual(node([cli, 'sql', 'delete from lines']).status, 2);
  assert.ok(node([cli, 'sql', 'with x as (select 1) delete from lines']).stdout.startsWith('log-db:'));

  const long = Array.from({ length: 400 }, (_, i) => (i === 99 ? 'ERROR disk full' : `ok ${i}`)).join('\n');
  const hookFile = path.join(root, skills, 'log-db', 'hook.js');
  const fire = (payload) => JSON.parse(spawnSync(process.execPath, [hookFile, tool], { cwd: root, env, encoding: 'utf8', input: JSON.stringify(payload) }).stdout);
  const payload = tool === 'antigravity'
    ? { toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } }, result: long, cwd: root }
    : { tool_name: 'Bash', tool_input: { command: 'npm test' }, tool_response: long, cwd: root };
  node([cli, 'note', 'npm test']);
  assert.ok(node([cli, 'line']).stdout.includes('`npm test`'));
  if (tool === 'claude') {
    assert.ok(fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8').includes('log-db/cli.js line'));
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, 'claude-args.json'), 'utf8')), ['plugin', 'install', 'output-vault@ai-dev-kit-mods', '--scope', 'project']);
  } else {
    const out = fire(payload);
    const digest = out.overwriteResult ?? out.reason ?? out.output;
    assert.ok(digest.startsWith('[log-db') && digest.includes('100: ERROR disk full'), JSON.stringify(out));
    const rows = fs.readdirSync(path.join(home, '.ai-dev-kit', 'usage', 'log'));
    assert.ok(rows.length >= 1);
    const wired = { codex: '.codex/hooks.json', antigravity: '.agents/hooks.json', opencode: '.opencode/plugins/ai-dev-kit-log-db.js' }[tool];
    assert.ok(fs.readFileSync(path.join(root, wired), 'utf8').includes(tool === 'opencode' ? 'tool.execute.after' : 'log-db/hook.js'));
  }

  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('log-db.test.js passed');
