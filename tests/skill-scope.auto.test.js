const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { matchSkills, plan, loadTriggers } = require('../skills/meta/skill-scope.auto.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const CLI = path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.auto.js');
const triggers = loadTriggers();

// A project with a manifest listing a few archivable skills, laid out like install-kit leaves it.
function makeProject(names) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scope space-'));
  const skills = {};
  for (const n of names) {
    fs.mkdirSync(path.join(root, '.claude', 'skills', n), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude', 'skills', n, 'SKILL.md'), '---\nname: ' + n + '\n---\n');
    skills[n] = { dir: 'skills/workflow', companions: [] };
  }
  fs.writeFileSync(path.join(root, '.ai-dev-kit.json'), JSON.stringify({ version: 1, tool: 'claude', skillRoot: '.claude/skills', skills, archived: {} }));
  return root;
}
const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
const active = (root) => fs.readdirSync(path.join(root, '.claude', 'skills')).filter((n) => n !== 'package.json').sort();

t('whole-word match: "model" does not trigger mod-writer, "mod" and "hooks" do', () => {
  assert.ok(!matchSkills('tune the model', triggers).includes('mod-writer'));
  assert.ok(matchSkills('write a mod', triggers).includes('mod-writer'));
  assert.ok(matchSkills('add some hooks', triggers).includes('mod-writer'));
});

t('prefix trigger: "performance" fires perf-audit', () => {
  assert.deepStrictEqual(matchSkills('check performance', triggers), ['perf-audit']);
});

t('plan: no task archives every installed archivable skill', () => {
  const p = plan('', [], triggers, ['perf-audit', 'ui-design', 'handover'], []);
  assert.deepStrictEqual(p.archive, ['perf-audit', 'ui-design']);
  assert.deepStrictEqual(p.loaded, []);
});

t('plan: --keep overrides the task, and permanent skills are never planned', () => {
  const p = plan('fix the bug', ['perf-audit'], triggers, ['perf-audit', 'handover'], []);
  assert.deepStrictEqual(p.archive, []);
  assert.deepStrictEqual(p.loaded, ['perf-audit']);
});

t('apply with no task archives; apply with a task restores only the match', () => {
  const root = makeProject(['perf-audit', 'ui-design', 'handover']);
  assert.strictEqual(run('apply', '--root', root).status, 0);
  assert.deepStrictEqual(active(root), ['handover']);
  const r = run('apply', '--root', root, '--task', 'redesign the landing page');
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(active(root), ['handover', 'ui-design']);
  assert.ok(/ui-design/.test(r.stdout));
});

t('second apply with the same task changes nothing', () => {
  const root = makeProject(['perf-audit', 'ui-design']);
  run('apply', '--root', root, '--task', 'design');
  const before = active(root);
  run('apply', '--root', root, '--task', 'design');
  assert.deepStrictEqual(active(root), before);
});

t('--dry-run moves nothing; --json prints one document', () => {
  const root = makeProject(['perf-audit']);
  const r = run('apply', '--root', root, '--dry-run', '--json');
  assert.deepStrictEqual(active(root), ['perf-audit']);
  assert.deepStrictEqual(JSON.parse(r.stdout).archive, ['perf-audit']);
});

t('bad usage exits 2 with one usage line; no manifest exits 1', () => {
  const bad = run('nope');
  assert.strictEqual(bad.status, 2);
  assert.strictEqual(bad.stderr.trim().split('\n').length, 1);
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'scope-empty-'));
  assert.strictEqual(run('apply', '--root', empty).status, 1);
});

t('task given as plain trailing words, as /next passes $ARGUMENTS', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  run('apply', '--root', root);
  const r = run('apply', '--root', root, 'check', 'responsive', 'layout', 'on', 'mobile');
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(active(root), ['responsive-check']);
});

t('--add-only archives nothing; --quiet prints nothing unless a skill was restored', () => {
  const root = makeProject(['perf-audit', 'ui-design']);
  run('apply', '--root', root);
  const none = run('apply', '--root', root, '--add-only', '--quiet', 'fix', 'the', 'bug');
  assert.strictEqual(none.stdout, '');
  const hit = run('apply', '--root', root, '--add-only', '--quiet', 'redesign', 'the', 'theme');
  assert.deepStrictEqual(active(root), ['ui-design']);
  const later = run('apply', '--root', root, '--add-only', '--quiet', 'ok', 'continue');
  assert.deepStrictEqual(active(root), ['ui-design']);
  assert.ok(/ui-design/.test(hit.stdout));
});

t('locked theme: ux-theory restores on expansion words only; unlocked: on any theory word', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lock space-'));
  assert.ok(matchSkills('tweak the colour', triggers, root).includes('ux-theory'));
  fs.writeFileSync(path.join(root, 'DESIGN.md'), '# Theme\n\n## Component inventory\n- button\n');
  assert.ok(!matchSkills('tweak the colour', triggers, root).includes('ux-theory'));
  assert.ok(matchSkills('add a new card variant', triggers, root).includes('ux-theory'));
  assert.ok(matchSkills('retheme the site', triggers, root).includes('ux-theory'));
});

t('a DESIGN.md without the inventory heading does not lock', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
  fs.writeFileSync(path.join(root, 'DESIGN.md'), '# Theme draft\n');
  assert.ok(matchSkills('pick a palette', triggers, root).includes('ux-theory'));
});

// run: restores an archived skill, then runs its script from the installed layout
t('run restores an archived skill and runs its script with the remaining arguments', () => {
  const { doInstall, doArchive } = require('../skills/meta/install-kit.cli.js');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run space-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0' }));
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), '# Changelog\n');
  doInstall({ library: path.join(__dirname, '..'), root, tool: 'claude', skills: ['skill-scope', 'version-bump'] });
  doArchive({ root, skills: ['version-bump'] });
  assert.ok(!fs.existsSync(path.join(root, '.claude', 'skills', 'version-bump')));
  const r = spawnSync(process.execPath, [path.join(root, '.claude', 'skills', 'skill-scope', 'auto.js'), 'run', 'version-bump', 'bump.js', 'patch', '--dry-run', '--no-changelog'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /1\.0\.0 -> 1\.0\.1/);
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'version-bump', 'bump.js')));
});

t('run with a missing script exits 1 with one error line; bad names exit 2', () => {
  const { doInstall } = require('../skills/meta/install-kit.cli.js');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run2-'));
  doInstall({ library: path.join(__dirname, '..'), root, tool: 'claude', skills: ['skill-scope'] });
  const auto = path.join(root, '.claude', 'skills', 'skill-scope', 'auto.js');
  const missing = spawnSync(process.execPath, [auto, 'run', 'nothing', 'x.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(missing.status, 1);
  assert.strictEqual(missing.stderr.trim().split('\n').length, 1);
  assert.strictEqual(spawnSync(process.execPath, [auto, 'run', '../evil', 'x.js'], { cwd: root, encoding: 'utf8' }).status, 2);
  assert.strictEqual(spawnSync(process.execPath, [auto, 'run', 'skill-scope', '../auto.js'], { cwd: root, encoding: 'utf8' }).status, 2);
});

t('/next mode words never act as task words: tsk-note and tsk-start restore what the bare task restores', () => {
  const base = makeProject(['perf-audit', 'responsive-check']);
  run('apply', '--root', base);
  run('apply', '--root', base, 'check', 'responsive', 'layout', 'on', 'mobile');
  for (const mode of ['tsk-note', 'tsk-start', 'TSK-NOTE']) {
    const root = makeProject(['perf-audit', 'responsive-check']);
    run('apply', '--root', root);
    assert.strictEqual(run('apply', '--root', root, mode, 'check', 'responsive', 'layout', 'on', 'mobile').status, 0);
    assert.deepStrictEqual(active(root), active(base), mode);
  }
});
t('a bare mode word is an empty task: everything archivable is archived', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  assert.strictEqual(run('apply', '--root', root, 'tsk-note').status, 0);
  assert.deepStrictEqual(active(root), []);
});
t('no scope trigger contains the mode words note or start', () => {
  for (const [skill, words] of Object.entries(triggers.skills)) {
    for (const w of [].concat(words.words || words)) assert.ok(!/^(note|start)/i.test(String(w)), skill + ': ' + w);
  }
});
t('drop archives only archivable skills; add restores; list and report show it', () => {
  const root = makeProject(['perf-audit', 'responsive-check', 'handover']);
  const d = run('drop', '--root', root, 'perf-audit', 'handover');
  assert.ok(/archived perf-audit/.test(d.stdout) && /pinned, not moved: handover/.test(d.stdout), d.stdout);
  assert.deepStrictEqual(active(root), ['handover', 'responsive-check']);
  assert.ok(/archived \(1\):\s+perf-audit/.test(run('list', '--only', 'archived', '--root', root).stdout));
  const a = run('add', '--root', root, 'perf-audit');
  assert.ok(/restored perf-audit -- read .*perf-audit\/SKILL\.md now/.test(a.stdout), a.stdout);
  assert.ok(/not installed: nope/.test(run('add', '--root', root, 'nope').stdout));
});
t('report lists manual moves since the last mark and --mark starts a new window', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  run('drop', '--root', root, 'perf-audit');
  run('add', '--root', root, 'perf-audit');
  const r1 = run('report', '--root', root, '--mark');
  assert.ok(/restored by you: perf-audit/.test(r1.stdout) && /archived by you: perf-audit/.test(r1.stdout), r1.stdout);
  const r2 = run('report', '--root', root);
  assert.ok(!/by you/.test(r2.stdout) && /archived now \(0\): none/.test(r2.stdout), r2.stdout);
});
t('a task-word restore shows in the report as restored by task words', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  run('apply', '--root', root);
  run('apply', '--root', root, '--add-only', '--quiet', 'why', 'is', 'it', 'slow');
  assert.ok(/restored by task words: perf-audit/.test(run('report', '--root', root).stdout));
});
t('wrap with no task moves nothing; with a task it applies it and reports', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  assert.ok(/no next task given/.test(run('wrap', '--root', root).stdout));
  assert.deepStrictEqual(active(root), ['perf-audit', 'responsive-check']);
  const r = run('wrap', '--root', root, 'speed', 'up', 'the', 'page');
  assert.ok(/archived 1/.test(r.stdout) && /active for it: perf-audit/.test(r.stdout), r.stdout);
  assert.deepStrictEqual(active(root), ['perf-audit']);
});
t('/next --require-task: empty args, bad mode word and mode word alone move nothing', () => {
  for (const args of [[], ['check', 'responsive', 'layout'], ['tsk-note'], ['tsk-start']]) {
    const root = makeProject(['perf-audit', 'responsive-check']);
    const r = run('apply', '--root', root, '--require-task', ...args);
    assert.strictEqual(r.status, 0);
    assert.ok(/no skills moved/.test(r.stdout), args.join(' ') + ': ' + r.stdout);
    assert.deepStrictEqual(active(root), ['perf-audit', 'responsive-check'], args.join(' '));
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(root, '.ai-dev-kit.json'), 'utf8')).scopeLog, undefined);
  }
});
t('/next --require-task: tsk-note and tsk-start with a task still apply it', () => {
  for (const mode of ['tsk-note', 'tsk-start']) {
    const root = makeProject(['perf-audit', 'responsive-check']);
    const r = run('apply', '--root', root, '--require-task', mode, 'check', 'responsive', 'layout', 'on', 'mobile');
    assert.ok(/archived 1/.test(r.stdout), r.stdout);
    assert.deepStrictEqual(active(root), ['responsive-check']);
  }
});
t('/archive with no names archives every archivable skill; /archive restore with no names restores them all', () => {
  const root = makeProject(['perf-audit', 'responsive-check', 'handover']);
  const d = run('drop', '--root', root);
  assert.ok(/archived perf-audit, responsive-check/.test(d.stdout), d.stdout);
  assert.deepStrictEqual(active(root), ['handover']);
  const a = run('add', '--root', root);
  assert.ok(/restored perf-audit, responsive-check/.test(a.stdout), a.stdout);
  assert.deepStrictEqual(active(root), ['handover', 'perf-audit', 'responsive-check']);
});
t('report names archived skills the queued next task needs, names only', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  run('apply', '--root', root);
  fs.writeFileSync(path.join(root, 'handover.md'), '# H\n\n## Next task\ntsk-note: check responsive layout on mobile\n');
  const r = run('report', '--root', root);
  assert.ok(/next task needs archived: responsive-check -- run \/archive restore responsive-check/.test(r.stdout), r.stdout);
  assert.ok(!/perf-audit --/.test(r.stdout));
  assert.ok(!/next task needs/.test(run('report', '--root', root, '--mark').stdout));
});
t('/next writes the Next task line and the Skills block itself, touching nothing else', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  const hf = path.join(root, 'handover.md');
  fs.writeFileSync(hf, '# H\n\n## Current state\nkeep me\n\n## Next task\nold\n\n## Skills\narchived: old\n\n## Decisions\nkeep too\n');
  const r = run('apply', '--root', root, '--require-task', 'tsk-start', 'check', 'responsive', 'layout', 'on', 'mobile');
  assert.ok(/recorded in handover.md: tsk-start: check responsive layout on mobile/.test(r.stdout), r.stdout);
  const h = fs.readFileSync(hf, 'utf8');
  assert.ok(h.includes('## Next task\ntsk-start: check responsive layout on mobile\n'), h);
  assert.ok(h.includes('## Skills\narchived: perf-audit\n'), h);
  assert.ok(!h.includes('old') && h.includes('keep me') && h.includes('## Decisions\nkeep too'), h);
  assert.strictEqual(h.match(/## Next task/g).length, 1);
});
t('/next creates handover.md when missing, adds sections after Current state, drops an empty Skills block', () => {
  const root = makeProject(['handover']);
  const hf = path.join(root, 'handover.md');
  run('apply', '--root', root, '--require-task', 'tsk-note', 'write', 'docs');
  assert.strictEqual(fs.readFileSync(hf, 'utf8'), '# Handover\n\n## Next task\ntsk-note: write docs\n');
  fs.writeFileSync(hf, '# H\n\n## Current state\nx\n\n## Known issues\ny\n\n## Skills\narchived: old\n');
  run('apply', '--root', root, '--require-task', 'tsk-note', 'write', 'docs');
  const h = fs.readFileSync(hf, 'utf8');
  assert.ok(h.indexOf('## Current state') < h.indexOf('## Next task') && h.indexOf('## Next task') < h.indexOf('## Known issues'), h);
  assert.ok(!h.includes('## Skills'), h);
});
t('/next leaves the file alone and says so when a handover/ folder exists', () => {
  const root = makeProject(['perf-audit']);
  fs.mkdirSync(path.join(root, 'handover'));
  const r = run('apply', '--root', root, '--require-task', 'tsk-note', 'write', 'docs');
  assert.ok(/handover\/ folder exists/.test(r.stdout), r.stdout);
  assert.ok(!fs.existsSync(path.join(root, 'handover.md')));
});
t('pickup prints the queued task with its mode, the handover verbatim, then the skills report', () => {
  const root = makeProject(['perf-audit', 'responsive-check']);
  run('apply', '--root', root);
  fs.writeFileSync(path.join(root, 'handover.md'), '# H\n\n## Next task\ntsk-note: check responsive layout on mobile\n');
  const r = run('pickup', '--root', root);
  assert.ok(r.stdout.startsWith('NEXT TASK (queued, not started): tsk-note: check responsive layout on mobile'), r.stdout);
  assert.ok(r.stdout.includes('--- handover.md ---\n# H'), r.stdout);
  assert.ok(/next task needs archived: responsive-check/.test(r.stdout), r.stdout);
  fs.writeFileSync(path.join(root, 'handover.md'), '# H\n\n## Next task\ntsk-start: x\n');
  assert.ok(/^NEXT TASK \(was begun\)/.test(run('pickup', '--root', root).stdout));
});
t('pickup with no handover prints NO_HANDOVER_FILE, and works without an install manifest', () => {
  const root = makeProject(['perf-audit']);
  assert.ok(run('pickup', '--root', root).stdout.startsWith('NO_HANDOVER_FILE'));
  fs.mkdirSync(path.join(root, 'handover'));
  assert.ok(/handover\/ folder exists/.test(run('pickup', '--root', root).stdout));
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'bare-'));
  fs.writeFileSync(path.join(bare, 'handover.md'), '# H\n');
  const r = run('pickup', '--root', bare);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes('NEXT TASK: none recorded') && r.stdout.includes('# H'), r.stdout);
});

t('plan keeps role-session when a handover/ folder exists, whatever the task words', () => {
  const root = makeProject(['role-session']);
  assert.ok(plan('write a css file', [], triggers, ['role-session'], [], root).archive.includes('role-session'));
  fs.mkdirSync(path.join(root, 'handover'));
  const p = plan('write a css file', [], triggers, ['role-session'], [], root);
  assert.ok(!p.archive.includes('role-session') && p.keep.includes('role-session'));
});

t('run: bad skill or script names exit 2 with usage; a script that is not installed is explained in plain words', () => {
  const root = makeProject(['perf-audit']);
  const auto = path.join(root, '.claude', 'skills', 'skill-scope');
  fs.mkdirSync(auto, { recursive: true });
  fs.copyFileSync(CLI, path.join(auto, 'auto.js'));
  for (const f of fs.readdirSync(path.dirname(CLI))) if (/^skill-scope\.(move|explain)\.js$/.test(f)) fs.copyFileSync(path.join(path.dirname(CLI), f), path.join(auto, f.replace('skill-scope.', '') ));
  const go = (...a) => spawnSync(process.execPath, [path.join(auto, 'auto.js'), ...a], { encoding: 'utf8', cwd: root });
  const bad = go('run', 'Bad Name', 'x.js');
  assert.strictEqual(bad.status, 2);
  assert.match(bad.stderr, /^usage: skill-scope\.auto\.js run <skill> <script>/);
  assert.strictEqual(go('run', 'perf-audit').status, 2);
  const missing = go('run', 'perf-audit', 'nope.js');
  assert.strictEqual(missing.status, 1);
  assert.match(missing.stderr, /^error: The script skill-scope\/auto\.js is not installed in this project/);
});

t('list names active and archived skills with their trigger words', () => {
  const root = makeProject(['perf-audit', 'security-audit']);
  run('apply', '--root', root, '--task', 'nothing relevant at all');
  const out = run('archive', 'archived', '--root', root).stdout;
  assert.match(out, /^archived \(\d+\):\r?$/m);
  assert.match(out, /bring one back with \/archive restore <name>/);
  assert.match(run('archive', 'active', '--root', root).stdout, /^active, archivable \(\d+\):\r?$/m);
  const both = run('archive', 'list', '--root', root).stdout;
  assert.match(both, /^active, archivable \(\d+\):\r?$/m);
  assert.match(both, /\r?\n\r?\narchived \(\d+\):\r?$/m);
});

t('writeNext puts a blank line before a new section and none at the top of the file', () => {
  const { writeNext } = require('../skills/meta/skill-scope.auto.js');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-'));
  fs.writeFileSync(path.join(d, 'handover.md'), '# H\n\n## Current state\nx\n');
  writeNext(d, 'apply', 'do the thing', ['a'], ['b']);
  const text = fs.readFileSync(path.join(d, 'handover.md'), 'utf8');
  assert.match(text, /## Current state\nx\n\n## Next task\napply: do the thing\n\n## Skills\narchived: a\nrestored: b\n/);
  const e = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-'));
  fs.writeFileSync(path.join(e, 'handover.md'), '');
  writeNext(e, 'apply', 't', [], []);
  assert.ok(fs.readFileSync(path.join(e, 'handover.md'), 'utf8').trimStart().startsWith('## Next task') || /^\n*## Next task/.test(fs.readFileSync(path.join(e, 'handover.md'), 'utf8')));
});

t('one /archive command: no verb parks, restore brings back, list shows, unarchive still maps to restore', () => {
  const root = makeProject(['perf-audit', 'responsive-check', 'handover']);
  assert.ok(/archived perf-audit, responsive-check/.test(run('archive', '--root', root).stdout));
  assert.deepStrictEqual(active(root), ['handover']);
  assert.ok(/archived \(2\)/.test(run('archive', 'list', '--root', root).stdout));
  assert.ok(/restored perf-audit/.test(run('archive', 'restore', 'perf-audit', '--root', root).stdout));
  assert.deepStrictEqual(active(root), ['handover', 'perf-audit']);
  assert.ok(/restored responsive-check/.test(run('archive', 'unarchive', '--root', root).stdout));
  assert.ok(/archived perf-audit/.test(run('archive', 'perf-audit', '--root', root).stdout));
});
