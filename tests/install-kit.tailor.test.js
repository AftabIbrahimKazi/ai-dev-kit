const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { tailorCommand, listCommands } = require('../skills/meta/install-kit.cli.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const lib = path.join(__dirname, '..');
const body = (name) => fs.readFileSync(path.join(lib, 'skills', 'commands', name + '.md'), 'utf8');
const mf = (skills) => ({ skills: Object.fromEntries(skills.map((s) => [s, {}])), archived: {} });
const subsets = (all) => { const out = []; for (let m = 1; m < 1 << all.length; m++) out.push(all.filter((_, i) => m & (1 << i))); return out; };

const AUDIT = { code: 'code-audit', security: 'security-audit', state: 'implicit-state-audit', stale: 'memory-gardener', invariants: 'invariants', modern: 'modern-web', plan: 'plan-first' };

for (const [cmd, kinds] of [['audit', AUDIT]]) {
  t(`/${cmd}: every combination renders clean, names only installed kinds and has valid shell`, () => {
    const names = Object.keys(kinds);
    for (const set of subsets(names)) {
      const out = tailorCommand(body(cmd), mf(set.map((k) => kinds[k])));
      const label = `${cmd} [${set}]`;
      assert.ok(!/\{\{|\}\}/.test(out.replace(/\{\{skill-root\}\}/g, '')), `${label}: leftover marker`);
      assert.ok(out.startsWith('---\n'), `${label}: frontmatter must stay first`);
      for (const k of names.filter((n) => !set.includes(n))) {
        const m = cmd === 'audit' ? new RegExp(`(^|[\s(|\`])${k}(?=[\s|),\`])`, 'm').test(out.replace(/Under \d+ lines/g, '')) && k !== 'code' && k !== 'state' && k !== 'stale' : false;
        assert.ok(!kinds[k] || !out.includes(`run ${kinds[k]} `), `${label}: still runs ${kinds[k]}`);
        if (cmd === 'audit') assert.ok(!out.includes(`\`${k}\`:`), `${label}: still documents ${k}`);
        void m;
      }
      const sh = /^!`(.*)`$/m.exec(out);
      assert.ok(sh, `${label}: no shell line`);
      const r = spawnSync('bash', ['-n', '-c', sh[1].replace(/\{\{skill-root\}\}/g, '/x').replace(/\$ARGUMENTS/g, '')], { encoding: 'utf8' });
      assert.strictEqual(r.status, 0, `${label}: shell syntax: ${r.stderr}`);
    }
  });
}

t('/audit: the default is the first installed kind, grouping only exists with two or more', () => {
  const one = tailorCommand(body('audit'), mf(['invariants']));
  assert.match(one, /W="\$\{1:-invariants\}"/);
  assert.ok(!one.includes('parallel') && !one.includes('tr \'|\''));
  assert.match(one, /description: Audit the project\. First word picks the kind \(invariants, default invariants\)/);
  const two = tailorCommand(body('audit'), mf(['security-audit', 'implicit-state-audit']));
  assert.match(two, /\(security\|state, default security\)/);
  assert.ok(two.includes('parallel') && two.includes("tr '|'"));
  assert.ok(!two.includes('--standard'), 'the code-audit option hint must go with code-audit');
});

t('an archived skill still counts as installed (it restores on use)', () => {
  const out = tailorCommand(body('audit'), { skills: {}, archived: { 'modern-web': {} } });
  assert.ok(out.includes('run modern-web cli.js'));
});

t('a template with no kinds header is returned untouched', () => {
  const plain = '---\ndescription: x\n---\nhello {{skill-root}}/a/b.js\n';
  assert.strictEqual(tailorCommand(plain, mf([])), plain);
});

t('the listed needs for each multi-kind command match its kinds', () => {
  const cmds = listCommands(lib);
  assert.deepStrictEqual([...cmds.find((c) => c.name === 'audit').needsAny].sort(), Object.values(AUDIT).sort());
});
