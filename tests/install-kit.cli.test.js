const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  listSkills, doInstall, doUpdate, doUninstall, doArchive, doUnarchive, doMergeHooks, mergeHooks, extractCoreHooks,
  readManifest, applyContextCode, stripTemplatePreamble, detectStackSignals, eligibleCatalogNames, STACK_PRESETS,
  loadSkillPurposes, topCategory, orderedCategories, applyActiveStandards, STANDARD_ROW_LABELS, installStandards,
} = require('../skills/meta/install-kit.cli.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'install-cli-'));
const write = (root, rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

// Builds a tiny fake library with the same shape as the real one: a plain skill, a skill with two
// companions (one .js, one directory), comment-style, a coding-standards folder, and a rename ledger.
function makeLibrary() {
  const lib = tmp();
  write(lib, 'skills/workflow/handover.md', '---\nname: handover\n---\n# handover v1\n');
  write(lib, 'skills/workflow/role-session.md', '---\nname: role-session\n---\n# role-session\n');
  write(lib, 'skills/workflow/role-session.protocol.md', '# protocol\n');
  write(lib, 'skills/workflow/role-session.templates.md', '# templates\n');
  write(lib, 'skills/workflow/session-budget.md', '---\nname: session-budget\n---\n# budget\n');
  write(lib, 'skills/workflow/session-budget.compact.js', '// compact\n');
  write(lib, 'skills/addons/personality.md', '---\nname: personality\n---\n# personality\n');
  write(lib, 'skills/addons/personality.inject.js', '// inject\n');
  write(lib, 'skills/addons/personality.personas/male-pro.md', '# male-pro\n');
  write(lib, 'skills/standards/comment-style.md', '---\nname: comment-style\n---\n# comment-style\n**Active level: none**\n');
  write(lib, 'skills/meta/install-kit.md', '# orchestrator, excluded from catalog\n');
  write(lib, 'skills/meta/install-kit.cli.js', '// self, excluded\n');
  write(lib, 'skills/README.md', '# excluded\n');
  write(lib, 'coding-standards/index.md', '# index\n');
  write(lib, 'coding-standards/css-standards.md', '# css\n');
  write(
    lib,
    'coding-standards/CLAUDE.example.md',
    '# CLAUDE.example.md\n\nTemplate preamble line.\n\n---\n\n' +
      '# [CLAUDE.md | AGENTS.md] — [Project Name]\n\n' +
      '| Property | Value |\n|---|---|\n' +
      '| Context code | [2–4 chars you choose, e.g. `X7` — letters+digit, not a common string like `OK` or `007`; delete this row to use bare `[CX]`] |\n' +
      '| Project name | [Your project name] |\n\n---\n\n' +
      '## Skill Triggers\n\n' +
      'Load the skill BEFORE the action. Remove rows for skills not installed.\n\n' +
      '| Situation | Skill |\n|---|---|\n' +
      '| About to commit | `pre-commit` |\n' +
      '| A task touching 3+ files | `plan-first` |\n\n---\n\n' +
      '## Parallel-Session Coordination\n\n' +
      '(Remove this section if the project does not use the parallel-session system.)\n\n' +
      'Before claiming or resuming any task, read `handover/PROTOCOL.md`.\n\n---\n\n' +
      '## Project State\n\nFor current project state read `handover.md`.\n',
  );
  write(lib, 'migrations/RENAMES.md', '| Date | Old name | New name | Notes |\n|---|---|---|---|\n| 2026-01-01 | `old-handover` | `handover` | renamed |\n');
  write(
    lib,
    'skills/models/claude/hooks-enforcement.md',
    '---\nname: hooks-enforcement\n---\n# hooks-enforcement\n\n' +
      '<!-- hook:core -->\n```json\n{ "hooks": { "SessionStart": [{ "hooks": [{ "type": "command", "command": "echo one" }] }] } }\n```\n' +
      '<!-- hook:core -->\n```json\n{ "hooks": { "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "echo two" }] }] } }\n```\n' +
      'not core:\n```json\n{ "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo superseded" }] }] } }\n```\n',
  );
  return lib;
}

t('listSkills finds plain skills, multi-companion skills, and a companion directory, excluding install-kit/README', () => {
  const lib = makeLibrary();
  const catalog = listSkills(lib);
  assert.ok(catalog.handover);
  assert.strictEqual(catalog.handover.companions.length, 0);
  assert.ok(!catalog['install-kit']);
  assert.ok(catalog['role-session']);
  const roleTargets = catalog['role-session'].companions.map((c) => c.target).sort();
  assert.deepStrictEqual(roleTargets, ['protocol.md', 'templates.md']);
  const personalityTargets = catalog.personality.companions.map((c) => c.target).sort();
  assert.deepStrictEqual(personalityTargets, ['inject.js', 'personas']);
});

t('install copies a skill, its companions, the commonjs shield, and writes a manifest', () => {
  const lib = makeLibrary();
  const target = tmp();
  const res = doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover', 'session-budget'] });
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/handover/SKILL.md')));
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/session-budget/compact.js')));
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/package.json')));
  assert.match(fs.readFileSync(path.join(target, '.claude/skills/package.json'), 'utf8'), /"type":\s*"commonjs"/);
  const manifest = readManifest(target);
  assert.ok(manifest.skills.handover);
  assert.ok(manifest.skills['session-budget']);
  assert.strictEqual(res.verify.ok === false, true); // no session-protocol file yet in this test -- expected
});

t('install with a companion filter installs only the chosen companion', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['personality:inject'] });
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/personality/inject.js')));
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/personality/personas')));
});

t('a companion filter on mcp-manager still installs its config writer, plus only the chosen server file', () => {
  const lib = makeLibrary();
  write(lib, 'skills/mcp/mcp-manager.md', '---\nname: mcp-manager\n---\n# mcp-manager\n');
  write(lib, 'skills/mcp/mcp-manager.config.js', '// config\n');
  write(lib, 'skills/mcp/mcp-manager.stitch.md', '# stitch\n');
  write(lib, 'skills/mcp/mcp-manager.image-gen.md', '# image-gen\n');
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['mcp-manager:stitch'] });
  const dir = path.join(target, '.claude/skills/mcp-manager');
  assert.ok(fs.existsSync(path.join(dir, 'config.js')));
  assert.ok(fs.existsSync(path.join(dir, 'stitch.md')));
  assert.ok(!fs.existsSync(path.join(dir, 'image-gen.md')));
});

t('install with --standards copies coding-standards and creates a filled session-protocol file', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'], standards: true, contextCode: 'X7' });
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/coding-standards/index.md')));
  const body = fs.readFileSync(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.ok(!/Template preamble line/.test(body));
  assert.match(body, /\| Context code \| X7 \|/);
});

t('install with --standards prunes Skill Triggers rows for skills not installed and drops Parallel-Session Coordination when role-session is absent', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'], standards: true, contextCode: 'X7' });
  const body = fs.readFileSync(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.ok(!/pre-commit/.test(body));
  assert.ok(!/plan-first/.test(body));
  assert.ok(!/Parallel-Session Coordination/.test(body));
  assert.match(body, /## Project State/);
});

t('install with --standards keeps a Skill Triggers row and the Parallel-Session section when those skills are installed', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover', 'role-session'], standards: true, contextCode: 'X7' });
  const body = fs.readFileSync(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.match(body, /Parallel-Session Coordination/);
  assert.match(body, /handover\/PROTOCOL\.md/);
});

t('install with context-code "none" removes the Context code row', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'], standards: true, contextCode: 'none' });
  const body = fs.readFileSync(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.ok(!/Context code/.test(body));
});

t('install keeps an existing session-protocol file and only adds the missing Context code row', () => {
  const lib = makeLibrary();
  const target = tmp();
  write(target, 'CLAUDE.md', '# my own hand-written file\n');
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'], standards: true, contextCode: 'X7' });
  const body = fs.readFileSync(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.ok(body.startsWith('# my own hand-written file\n'), 'user content kept as-is');
  assert.match(body, /\| Context code \| X7 \|/);
  assert.doesNotMatch(body, /Skill Triggers/);
});

t('comment-style level is written on install and carried forward on update without re-passing it', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['comment-style'], commentStyleLevel: 'terse' });
  assert.match(fs.readFileSync(path.join(target, '.claude/skills/comment-style/SKILL.md'), 'utf8'), /Active level: terse/);
  write(lib, 'skills/standards/comment-style.md', '---\nname: comment-style\n---\n# comment-style v2\n**Active level: none**\n');
  doUpdate({ library: lib, root: target, skills: ['comment-style'] });
  const body = fs.readFileSync(path.join(target, '.claude/skills/comment-style/SKILL.md'), 'utf8');
  assert.match(body, /comment-style v2/);
  assert.match(body, /Active level: terse/);
});

t('update only touches skills recorded in the manifest, skipping an unmanifested folder', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'] });
  write(target, '.claude/skills/hand-authored/SKILL.md', '---\nname: hand-authored\n---\n# mine\n');
  const res = doUpdate({ library: lib, root: target, skills: ['hand-authored'] });
  assert.ok(res.skills[0].error);
  assert.ok(fs.readFileSync(path.join(target, '.claude/skills/hand-authored/SKILL.md'), 'utf8').includes('mine'));
});

t('update --all re-syncs every manifested skill and picks up a changed companion', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['session-budget'] });
  write(lib, 'skills/workflow/session-budget.compact.js', '// compact v2\n');
  doUpdate({ library: lib, root: target, all: true });
  assert.match(fs.readFileSync(path.join(target, '.claude/skills/session-budget/compact.js'), 'utf8'), /v2/);
});

t('a pending rename migration is reported but not applied without --apply-migrations', () => {
  const lib = makeLibrary();
  const target = tmp();
  write(target, '.claude/skills/old-handover/SKILL.md', '---\nname: old-handover\n---\n# old\n');
  const manifest = readManifest(target);
  manifest.tool = 'claude'; manifest.skillRoot = '.claude/skills'; manifest.protocolFile = 'CLAUDE.md'; manifest.skills['old-handover'] = { dir: 'workflow', companions: [] };
  require('../skills/meta/install-kit.cli.js').writeManifest(target, manifest);
  const res = doUpdate({ library: lib, root: target, skills: [] });
  assert.strictEqual(res.migrations.length, 1);
  assert.strictEqual(res.migrations[0].applied, false);
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/old-handover/SKILL.md')));
});

t('applying a rename migration moves learnings.md forward and removes the old folder', () => {
  const lib = makeLibrary();
  const target = tmp();
  write(target, '.claude/skills/old-handover/SKILL.md', '---\nname: old-handover\n---\n# old\n');
  write(target, '.claude/skills/old-handover/learnings.md', '- learned something\n');
  const manifest = readManifest(target);
  manifest.tool = 'claude'; manifest.skillRoot = '.claude/skills'; manifest.protocolFile = 'CLAUDE.md'; manifest.skills['old-handover'] = { dir: 'workflow', companions: [] };
  require('../skills/meta/install-kit.cli.js').writeManifest(target, manifest);
  doUpdate({ library: lib, root: target, skills: [], applyMigrations: 'all' });
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/old-handover')));
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/handover/SKILL.md')));
  assert.match(fs.readFileSync(path.join(target, '.claude/skills/handover/learnings.md'), 'utf8'), /learned something/);
});

t('merging two old skills into one keeps both learnings.md files', () => {
  const lib = makeLibrary();
  write(lib, 'migrations/RENAMES.md', ['| Date | Old name | New name | Notes |', '|---|---|---|---|', '| 2026-01-01 | `old-a` | `handover` | merged |', '| 2026-01-01 | `old-b` | `handover` | merged |', ''].join('\n'));
  const target = tmp();
  for (const n of ['old-a', 'old-b']) {
    write(target, '.claude/skills/' + n + '/SKILL.md', '---\nname: ' + n + '\n---\n# old\n');
    write(target, '.claude/skills/' + n + '/learnings.md', '- lesson from ' + n + '\n');
  }
  const manifest = readManifest(target);
  manifest.tool = 'claude'; manifest.skillRoot = '.claude/skills'; manifest.protocolFile = 'CLAUDE.md';
  manifest.skills['old-a'] = { dir: 'workflow', companions: [] }; manifest.skills['old-b'] = { dir: 'workflow', companions: [] };
  require('../skills/meta/install-kit.cli.js').writeManifest(target, manifest);
  doUpdate({ library: lib, root: target, skills: [], applyMigrations: 'all' });
  const text = fs.readFileSync(path.join(target, '.claude/skills/handover/learnings.md'), 'utf8');
  assert.match(text, /lesson from old-a/);
  assert.match(text, /lesson from old-b/);
});

t('uninstall removes only manifested skills and leaves an untracked folder alone', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover', 'session-budget'] });
  write(target, '.claude/skills/hand-authored/SKILL.md', '---\nname: hand-authored\n---\n# mine\n');
  const res = doUninstall({ root: target, skills: ['handover', 'hand-authored'] });
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/handover')));
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/hand-authored')));
  assert.ok(res.kept.some((k) => k.includes('hand-authored')));
});

t('uninstall drops the commonjs shield once no companion skill still needs it', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['session-budget'] });
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/package.json')));
  doUninstall({ root: target, all: true });
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/package.json')));
});

t('uninstall leaves coding-standards and the session-protocol file alone unless told to remove them', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'], standards: true, contextCode: 'X7' });
  doUninstall({ root: target, skills: ['handover'] });
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/coding-standards/index.md')));
  assert.ok(fs.existsSync(path.join(target, 'CLAUDE.md')));
});

t('uninstall --remove-standards removes coding-standards but still never deletes the protocol file', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'], standards: true, contextCode: 'X7' });
  doUninstall({ root: target, skills: ['handover'], removeStandards: true });
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/coding-standards')));
  assert.ok(fs.existsSync(path.join(target, 'CLAUDE.md')));
});

t('archive moves a manifested skill into archived-skills/, drops the shield, and updates the manifest', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover', 'session-budget'] });
  const res = doArchive({ root: target, skills: ['session-budget'] });
  assert.deepStrictEqual(res.archived.filter((a) => !a.startsWith('(')), ['session-budget']);
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/session-budget')));
  assert.ok(fs.existsSync(path.join(target, '.claude/archived-skills/session-budget/SKILL.md')));
  assert.ok(!fs.existsSync(path.join(target, '.claude/skills/package.json')));
  const manifest = readManifest(target);
  assert.ok(!manifest.skills['session-budget']);
  assert.ok(manifest.archived['session-budget']);
  assert.ok(manifest.skills.handover); // untouched
});

t('unarchive restores a skill and reinstates the shield if it needs one', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['session-budget'] });
  doArchive({ root: target, skills: ['session-budget'] });
  const res = doUnarchive({ root: target, skills: ['session-budget'] });
  assert.deepStrictEqual(res.restored, ['session-budget']);
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/session-budget/compact.js')));
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/package.json')));
  assert.ok(!fs.existsSync(path.join(target, '.claude/archived-skills/session-budget')));
  const manifest = readManifest(target);
  assert.ok(manifest.skills['session-budget']);
  assert.ok(!manifest.archived['session-budget']);
});

t('archive --all only touches currently-installed (not already-archived) skills, and leaves an untracked folder alone', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover', 'session-budget'] });
  write(target, '.claude/skills/hand-authored/SKILL.md', '---\nname: hand-authored\n---\n# mine\n');
  const res = doArchive({ root: target, all: true });
  assert.ok(res.archived.includes('handover'));
  assert.ok(res.archived.includes('session-budget'));
  assert.ok(fs.existsSync(path.join(target, '.claude/skills/hand-authored')));
  assert.ok(fs.existsSync(path.join(target, '.claude/archived-skills/handover/SKILL.md')));
});

t('unarchive an unknown name is reported and left alone rather than guessed at', () => {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'] });
  const res = doUnarchive({ root: target, skills: ['never-archived'] });
  assert.strictEqual(res.restored.length, 0);
  assert.ok(res.kept[0].includes('never-archived'));
});

t('extractCoreHooks pulls only the <!-- hook:core --> marked blocks, not the superseded one', () => {
  const lib = makeLibrary();
  const configs = extractCoreHooks(lib);
  assert.strictEqual(configs.length, 2);
  assert.ok(configs.some((c) => c.hooks.SessionStart));
  assert.ok(configs.some((c) => c.hooks.UserPromptSubmit));
  assert.ok(!configs.some((c) => c.hooks.PreToolUse));
});

t('merge-hooks writes settings.json fresh when none exists', () => {
  const lib = makeLibrary();
  const target = tmp();
  const res = doMergeHooks({ library: lib, root: target });
  assert.deepStrictEqual(res.added.sort(), ['SessionStart', 'UserPromptSubmit']);
  const settings = JSON.parse(fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8'));
  assert.strictEqual(settings.hooks.SessionStart.length, 1);
  assert.strictEqual(settings.hooks.UserPromptSubmit.length, 1);
});

t('merge-hooks merges into an existing settings.json without touching unrelated keys, and is idempotent', () => {
  const lib = makeLibrary();
  const target = tmp();
  write(target, '.claude/settings.json', JSON.stringify({ permissions: { allow: ['Bash'] }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo existing' }] }] } }));
  doMergeHooks({ library: lib, root: target });
  const res2 = doMergeHooks({ library: lib, root: target }); // second run should add nothing new
  assert.strictEqual(res2.added.length, 0);
  const settings = JSON.parse(fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8'));
  assert.deepStrictEqual(settings.permissions, { allow: ['Bash'] });
  assert.strictEqual(settings.hooks.PreToolUse.length, 1);
  assert.strictEqual(settings.hooks.PreToolUse[0].hooks[0].command, 'echo existing');
  assert.strictEqual(settings.hooks.SessionStart.length, 1);
});

t('mergeHooks never adds a duplicate of an entry that is already present', () => {
  const target = tmp();
  const config = { hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo x' }] }] } };
  mergeHooks(target, [config]);
  const res = mergeHooks(target, [config]);
  assert.strictEqual(res.added.length, 0);
  const settings = JSON.parse(fs.readFileSync(path.join(target, '.claude/settings.json'), 'utf8'));
  assert.strictEqual(settings.hooks.SessionStart.length, 1);
});

t('applyContextCode substitutes the row value and "none" removes the row entirely', () => {
  const row = '| Context code | [placeholder] |\n| Project name | [x] |\n';
  assert.match(applyContextCode(row, 'Z9'), /\| Context code \| Z9 \|/);
  assert.ok(!/Context code/.test(applyContextCode(row, 'none')));
});

t('stripTemplatePreamble drops everything above the CLAUDE.md|AGENTS.md heading', () => {
  const body = 'preamble\n---\n# [CLAUDE.md | AGENTS.md] — [Project Name]\nbody\n';
  assert.strictEqual(stripTemplatePreamble(body), '# [CLAUDE.md | AGENTS.md] — [Project Name]\nbody\n');
});

t('detectStackSignals finds nothing in an empty project', () => {
  assert.deepStrictEqual(detectStackSignals(tmp(), 'claude'), []);
});

t('detectStackSignals no longer pins skills for three.js or Astro (Claude handles both without a skill)', () => {
  const three = tmp();
  write(three, 'package.json', JSON.stringify({ dependencies: { three: '^0.160.0' } }));
  assert.deepStrictEqual(detectStackSignals(three, 'claude'), []);
  const astro = tmp();
  write(astro, 'astro.config.mjs', 'export default {};');
  write(astro, 'package.json', JSON.stringify({ devDependencies: { astro: '^5.0.0' } }));
  assert.deepStrictEqual(detectStackSignals(astro, 'claude'), []);
});

t('detectStackSignals matches Shopify from shopify.theme.toml', () => {
  const root = tmp();
  write(root, 'shopify.theme.toml', 'name = "theme"\n');
  const matches = detectStackSignals(root, 'claude');
  assert.deepStrictEqual(matches.map((m) => m.name), ['shopify-toolkit-install']);
});

t('detectStackSignals matches an existing memory-bank/ folder', () => {
  const root = tmp();
  write(root, 'memory-bank/placeholder.md', 'x');
  const matches = detectStackSignals(root, 'claude');
  assert.deepStrictEqual(matches.map((m) => m.name), ['memory-bank']);
});

t('detectStackSignals only matches hooks-enforcement for the claude tool, and only with real hooks configured', () => {
  const root = tmp();
  write(root, '.claude/settings.json', JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'x' }] }] } }));
  assert.deepStrictEqual(detectStackSignals(root, 'claude').map((m) => m.name), ['hooks-enforcement']);
  assert.deepStrictEqual(detectStackSignals(root, 'opencode'), []);

  const emptyHooksRoot = tmp();
  write(emptyHooksRoot, '.claude/settings.json', JSON.stringify({ hooks: {} }));
  assert.deepStrictEqual(detectStackSignals(emptyHooksRoot, 'claude'), []);
});

t('STACK_PRESETS has no row for a stack without a real skill or coding-standards gap note', () => {
  assert.deepStrictEqual(STACK_PRESETS.astro.skills, []);
  assert.strictEqual(STACK_PRESETS.astro.gap, undefined);
  assert.deepStrictEqual(STACK_PRESETS.nextjs.skills, []);
  assert.ok(STACK_PRESETS.nextjs.gap);
  assert.deepStrictEqual(STACK_PRESETS.laravel.skills, []);
  assert.ok(STACK_PRESETS.laravel.gap);
});

t('eligibleCatalogNames drops addons/MCP and the opt-in meta skills, keeps everything else', () => {
  const catalog = {
    handover: { dir: 'workflow', companions: [] },
    'coding-standards': { dir: 'standards', companions: [] },
    'threejs-scene': { dir: 'stack', companions: [] },
    narrate: { dir: 'addons', companions: [] },
    'mcp-manager': { dir: 'mcp', companions: [] },
    'mod-setup': { dir: 'meta', companions: [] },
    'misfire-log': { dir: 'meta', companions: [] },
    'skill-scope': { dir: 'meta', companions: [] },
  };
  assert.deepStrictEqual(
    eligibleCatalogNames(catalog).sort(),
    ['coding-standards', 'handover', 'skill-scope', 'threejs-scene'],
  );
});

t('loadSkillPurposes parses the Skill/Purpose README tables and flattens nested markdown links', () => {
  const lib = tmp();
  write(
    lib,
    'skills/README.md',
    '# Skills Library\n\n## workflow/\n| Skill | Purpose |\n|---|---|\n' +
      '| [handover](workflow/handover.md) | Session continuity via handover.md |\n' +
      '| [role-session](workflow/role-session.md) | Parallel-session lanes (+ [templates](workflow/role-session.templates.md)) |\n',
  );
  const purposes = loadSkillPurposes(lib);
  assert.strictEqual(purposes.handover, 'Session continuity via handover.md');
  assert.strictEqual(purposes['role-session'], 'Parallel-session lanes (+ templates)');
  assert.strictEqual(purposes['not-a-skill'], undefined);
});

t('loadSkillPurposes returns {} when the README does not exist', () => {
  assert.deepStrictEqual(loadSkillPurposes(tmp()), {});
});

t('topCategory collapses a nested dir (models/claude) to its top-level segment', () => {
  assert.strictEqual(topCategory('models/claude'), 'models');
  assert.strictEqual(topCategory('models/opencode'), 'models');
  assert.strictEqual(topCategory('workflow'), 'workflow');
  assert.strictEqual(topCategory(''), '(uncategorized)');
});

t('orderedCategories puts known categories in install-kit.md\'s documented order, unknown ones alphabetically after', () => {
  assert.deepStrictEqual(
    orderedCategories(['mcp', 'addons', 'models', 'workflow']),
    ['models', 'workflow', 'addons', 'mcp'],
  );
  assert.deepStrictEqual(
    orderedCategories(['zzz', 'workflow', 'aaa']),
    ['workflow', 'aaa', 'zzz'],
  );
});

t('applyActiveStandards resolves the Script-standard placeholder to the chosen file', () => {
  const body = '| Script standard | `coding-standards/[js-standards OR ts-standards OR js-and-ts-standards].md` |\n';
  assert.match(applyActiveStandards(body, { scriptStandard: 'js-and-ts' }), /`coding-standards\/js-and-ts-standards\.md`/);
  assert.match(applyActiveStandards(body, { scriptStandard: 'ts' }), /`coding-standards\/ts-standards\.md`/);
});

t('applyActiveStandards drops rows for standards not in the active set, leaves Script/Framework rows and other sections untouched', () => {
  const body =
    '## Active Standards\n\n| Standard | Active |\n|---|---|\n' +
    '| CSS standard | `coding-standards/css-standards.md` |\n' +
    '| HTML standard | `coding-standards/html-standards.md` |\n' +
    '| Script standard | `coding-standards/[js-standards OR ts-standards OR js-and-ts-standards].md` |\n' +
    '| SEO standard | `coding-standards/seo-standards.md` |\n' +
    '| Framework | `coding-standards/frameworks/[framework].md` (remove if not applicable) |\n\n' +
    '## Project-Specific Context\n\nsomething else entirely\n';
  const out = applyActiveStandards(body, { active: new Set(['css']) });
  assert.match(out, /CSS standard/);
  assert.ok(!/HTML standard/.test(out));
  assert.ok(!/SEO standard/.test(out));
  assert.match(out, /Script standard/);
  assert.match(out, /\| Framework \|/);
  assert.match(out, /Project-Specific Context/);
});

t('applyActiveStandards with no active set leaves every Active Standards row in place', () => {
  const body = '## Active Standards\n\n| CSS standard | x |\n| HTML standard | y |\n\n## Next\n';
  assert.strictEqual(applyActiveStandards(body, {}), body);
});

t('STANDARD_ROW_LABELS excludes Script standard and the two Framework rows (resolved/left untouched separately)', () => {
  const labels = Object.values(STANDARD_ROW_LABELS);
  assert.ok(!labels.includes('Script standard'));
  assert.ok(!labels.includes('Framework'));
  assert.ok(!labels.includes('CSS Framework'));
  assert.strictEqual(Object.keys(STANDARD_ROW_LABELS).length, 11);
});

t('installStandards agentReady writes the CLAUDE.md line and the audit flag once; without it neither', () => {
  const repoRoot = path.join(__dirname, '..');
  const on = tmp();
  installStandards(repoRoot, on, 'CLAUDE.md', { agentReady: true });
  installStandards(repoRoot, on, 'CLAUDE.md', { agentReady: true });
  const body = fs.readFileSync(path.join(on, 'CLAUDE.md'), 'utf8');
  assert.strictEqual(body.split('apply UI-BTN-19').length - 1, 1);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(on, '.claude', 'code-audit.json'), 'utf8')).agentReady, true);
  const off = tmp();
  installStandards(repoRoot, off, 'CLAUDE.md', {});
  assert.ok(!fs.readFileSync(path.join(off, 'CLAUDE.md'), 'utf8').includes('UI-BTN-19'));
  assert.ok(!fs.existsSync(path.join(off, '.claude', 'code-audit.json')));
});

t('installStandards against the real CLAUDE.example.md resolves the script standard and prunes inactive rows', () => {
  const repoRoot = path.join(__dirname, '..');
  const target = tmp();
  const result = installStandards(repoRoot, target, 'CLAUDE.md', {
    activeStandards: { scriptStandard: 'ts', active: new Set(['css', 'html', 'git']) },
  });
  assert.ok(result.protocolCreated);
  const body = fs.readFileSync(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.match(body, /\| Script standard \| `ts-standards\.md` \|/);
  assert.match(body, /\| CSS standard \| `css-standards\.md` \|/);
  assert.match(body, /\| HTML standard \|/);
  assert.match(body, /\| Git standard \|/);
  assert.ok(!/\| Versioning standard \|/.test(body));
  assert.ok(!/\| SEO standard \|/.test(body));
  assert.ok(!/\| QA standard \|/.test(body));
  assert.ok(!/\| Framework \|/.test(body), 'an unfilled Framework row is left out of the installed file');
  assert.ok(body.length <= 2000, 'the installed protocol file stays within its 2,000-character budget (' + body.length + ')');
});

t('the Design standard row is pruned unless design is active, and kept when it is', () => {
  const body = ['## Active Standards', '', '| Standard | Active |', '|---|---|', '| QA standard | `a` |', '| Design standard | `b` |', '', '## Next', ''].join('\n');
  assert.ok(!/Design standard/.test(applyActiveStandards(body, { active: new Set(['qa']) })));
  assert.match(applyActiveStandards(body, { active: new Set(['qa', 'design']) }), /Design standard/);
});

t('uninstall, archive and unarchive without --skills or --all fail with exit 2 instead of doing nothing', () => {
  const { spawnSync } = require('node:child_process');
  const cli = path.join(__dirname, '..', 'skills', 'meta', 'install-kit.cli.js');
  for (const cmd of ['uninstall', 'archive', 'unarchive']) {
    const r = spawnSync(process.execPath, [cli, cmd, '--root', tmp(), '--tool', 'claude'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.strictEqual(r.status, 2, cmd);
    assert.match(r.stderr, /needs --skills a,b or --all/);
  }
});

process.on('exit', () => { if (process.exitCode) console.log('\ninstall-kit.cli.test: FAILED'); else console.log('\ninstall-kit.cli.test: all passed'); });

// Archived skills must still be reachable: hooks archive them every session, so update and uninstall cannot skip them.
function archivedProject() {
  const lib = makeLibrary();
  const target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover', 'role-session'] });
  doArchive({ root: target, skills: ['role-session'] });
  return { lib, target };
}

t('update --all refreshes an archived skill in place and keeps it archived', () => {
  const { lib, target } = archivedProject();
  write(lib, 'skills/workflow/role-session.md', '---\nname: role-session\n---\n# role-session v2\n');
  doUpdate({ library: lib, root: target, all: true, skills: [] });
  const body = fs.readFileSync(path.join(target, '.claude', 'archived-skills', 'role-session', 'SKILL.md'), 'utf8');
  assert.ok(body.includes('v2'));
  assert.ok(!fs.existsSync(path.join(target, '.claude', 'skills', 'role-session')));
  assert.ok(readManifest(target).archived['role-session']);
});

t('uninstall --all removes an archived skill and the empty archive folder', () => {
  const { target } = archivedProject();
  const res = doUninstall({ root: target, all: true, skills: [] });
  assert.ok(res.removed.some((r) => r.endsWith('archived-skills/role-session')));
  assert.ok(!fs.existsSync(path.join(target, '.claude', 'archived-skills')));
  assert.deepStrictEqual(readManifest(target).archived, {});
});

t('installing a skill that is archived makes it active and drops the archive copy', () => {
  const { lib, target } = archivedProject();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['role-session'] });
  assert.ok(fs.existsSync(path.join(target, '.claude', 'skills', 'role-session', 'SKILL.md')));
  assert.ok(!fs.existsSync(path.join(target, '.claude', 'archived-skills', 'role-session')));
  assert.deepStrictEqual(readManifest(target).archived, {});
});

t('ARCHIVABLE_SKILLS comes from skill-scope.triggers.json and includes ux-theory', () => {
  const { ARCHIVABLE_SKILLS } = require('../skills/meta/install-kit.cli.js');
  const keys = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'skills', 'meta', 'skill-scope.triggers.json'), 'utf8')).skills);
  assert.deepStrictEqual([...ARCHIVABLE_SKILLS].sort(), keys.sort());
  assert.ok(ARCHIVABLE_SKILLS.includes('ux-theory'));
});

// Hooks lifecycle: update adds new kit hooks only where the project opted in; uninstall --remove-hooks removes only the kit's entries.
function hooksLibrary() {
  const lib = makeLibrary();
  write(lib, 'skills/models/claude/hooks-enforcement.md',
    '# hooks\n<!-- hook:core -->\n```json\n{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"echo one"}]}]}}\n```\n' +
    '<!-- hook:core -->\n```json\n{"hooks":{"UserPromptSubmit":[{"hooks":[{"type":"command","command":"echo two"}]}]}}\n```\n');
  return lib;
}
const readSettingsFile = (root) => JSON.parse(fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8'));

t('update adds a newly shipped kit hook when the project already has a kit hook', () => {
  const lib = hooksLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'] });
  write(target, '.claude/settings.json', JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo one' }] }] } }));
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.deepStrictEqual(res.hooksAdded, ['UserPromptSubmit']);
  assert.ok(readSettingsFile(target).hooks.UserPromptSubmit);
});

t('update leaves settings.json alone when the project never opted in to kit hooks', () => {
  const lib = hooksLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'] });
  write(target, '.claude/settings.json', JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } }));
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.deepStrictEqual(res.hooksAdded, []);
  assert.strictEqual(readSettingsFile(target).hooks.UserPromptSubmit, undefined);
});

t('uninstall --remove-hooks removes only the kit entries and keeps the user hooks and settings', () => {
  const lib = hooksLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'] });
  doMergeHooks({ library: lib, root: target, skills: [] });
  const s = readSettingsFile(target);
  s.hooks.SessionStart.push({ hooks: [{ type: 'command', command: 'echo mine' }] });
  s.permissions = { allow: ['Bash(ls)'] };
  write(target, '.claude/settings.json', JSON.stringify(s));
  const res = doUninstall({ library: lib, root: target, all: true, removeHooks: true, skills: [] });
  assert.ok(res.removed.some((r) => r.includes('2 kit hooks')));
  const after = readSettingsFile(target);
  assert.deepStrictEqual(after.hooks.SessionStart, [{ hooks: [{ type: 'command', command: 'echo mine' }] }]);
  assert.strictEqual(after.hooks.UserPromptSubmit, undefined);
  assert.deepStrictEqual(after.permissions, { allow: ['Bash(ls)'] });
});

t('uninstall without --remove-hooks keeps the hooks and says so', () => {
  const lib = hooksLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['handover'] });
  doMergeHooks({ library: lib, root: target, skills: [] });
  const res = doUninstall({ library: lib, root: target, all: true, skills: [] });
  assert.ok(res.kept.some((k) => k.includes('--remove-hooks')));
  assert.ok(readSettingsFile(target).hooks.SessionStart);
});

// Slash commands: copied for installed skills, tracked with a hash, refreshed by update, removed by uninstall.
function commandsLibrary() {
  const lib = makeLibrary();
  write(lib, 'skills/commands/next.md', '---\ndescription: next\n---\n!`node {{skill-root}}/skill-scope/auto.js apply $ARGUMENTS`\nv1\n');
  write(lib, 'skills/commands/audit.md', '---\ndescription: audit\n---\n!`node {{skill-root}}/skill-scope/auto.js run code-audit audit.js $ARGUMENTS`\nv1\n');
  write(lib, 'skills/commands/kit.md', '---\ndescription: kit\n---\nplain\n');
  write(lib, 'skills/commands/narration.md', '---\ndescription: n\n---\n!`node {{skill-root}}/narrate/speak.js $ARGUMENTS`\n');
  write(lib, 'skills/standards/code-audit.md', '---\nname: code-audit\n---\n# code-audit\n');
  write(lib, 'skills/meta/skill-scope.md', '---\nname: skill-scope\n---\n# skill-scope\n');
  write(lib, 'skills/addons/narrate.md', '---\nname: narrate\n---\n# narrate\n');
  return lib;
}
const cmdFile = (root, name) => path.join(root, '.claude', 'commands', name + '.md');

t('install copies commands whose skill is installed, renders {{skill-root}}, and leaves a self-installed addon command to its setup', () => {
  const lib = commandsLibrary(), target = tmp();
  const res = doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope', 'narrate'] });
  assert.deepStrictEqual(res.commands.added.sort(), ['kit', 'next']);
  const nextBody = fs.readFileSync(cmdFile(target, 'next'), 'utf8');
  assert.ok(nextBody.includes(`node -e "let d=process.cwd(),f='.claude/skills/skill-scope/auto.js',p;`) && nextBody.includes(`process.argv.slice(1)`) && nextBody.includes(`" -- apply`), 'script path found by walking up to the install, one node process');
  assert.ok(!/\$\(|`/.test((nextBody.split('\n').find((l) => l.startsWith('!')) || '').slice(2, -1)), 'no command substitution or backtick inside the injected line (PowerShell reads them differently)');
  assert.ok(!nextBody.includes('git rev-parse'), 'no git-root anchor');
  assert.ok(!fs.existsSync(cmdFile(target, 'audit')));
  assert.ok(!fs.existsSync(cmdFile(target, 'narration')));
  assert.deepStrictEqual(Object.keys(readManifest(target).commands).sort(), ['kit', 'next']);
});

t('a command for an archived skill is still installed (its own run call restores the skill)', () => {
  const lib = commandsLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope', 'code-audit'], noCommands: true });
  doArchive({ root: target, skills: ['code-audit'] });
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.ok(res.commands.added.includes('audit'));
});

t('--no-commands installs no command files', () => {
  const lib = commandsLibrary(), target = tmp();
  const res = doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'], noCommands: true });
  assert.strictEqual(res.commands, undefined);
  assert.ok(!fs.existsSync(path.join(target, '.claude', 'commands')));
});

t('install never overwrites a command file the kit did not write', () => {
  const lib = commandsLibrary(), target = tmp();
  write(target, '.claude/commands/next.md', 'my own next');
  const res = doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  assert.strictEqual(fs.readFileSync(cmdFile(target, 'next'), 'utf8'), 'my own next');
  assert.ok(res.commands.kept.some((k) => k.startsWith('/next')));
  assert.strictEqual(readManifest(target).commands.next, undefined);
});

t('update refreshes an unedited command, leaves an edited one, and adds a newly eligible one', () => {
  const lib = commandsLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  write(lib, 'skills/commands/next.md', '---\ndescription: next\n---\n!`node {{skill-root}}/skill-scope/auto.js apply $ARGUMENTS`\nv2\n');
  let res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.deepStrictEqual(res.commands.updated, ['next']);
  assert.ok(fs.readFileSync(cmdFile(target, 'next'), 'utf8').includes('v2'));
  fs.writeFileSync(cmdFile(target, 'kit'), 'edited by me');
  write(lib, 'skills/commands/kit.md', '---\ndescription: kit\n---\nplain v2\n');
  res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.strictEqual(fs.readFileSync(cmdFile(target, 'kit'), 'utf8'), 'edited by me');
  assert.ok(res.commands.kept.some((k) => k.includes('/kit') && k.includes('edited')));
});

t('update removes an unedited command the kit no longer ships and untracks an edited one', () => {
  const lib = commandsLibrary(), target = tmp();
  write(lib, 'skills/commands/old.md', '---\ndescription: old\n---\n!`node {{skill-root}}/skill-scope/auto.js status`\nold\n');
  write(lib, 'skills/commands/gone.md', '---\ndescription: gone\n---\n!`node {{skill-root}}/skill-scope/auto.js status`\ngone\n');
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  assert.ok(fs.existsSync(cmdFile(target, 'old')) && fs.existsSync(cmdFile(target, 'gone')));
  fs.writeFileSync(cmdFile(target, 'gone'), 'edited by me');
  fs.rmSync(path.join(lib, 'skills', 'commands', 'old.md'));
  fs.rmSync(path.join(lib, 'skills', 'commands', 'gone.md'));
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.ok(res.commands.removed.some((r) => r.endsWith('commands/old.md')));
  assert.ok(!fs.existsSync(cmdFile(target, 'old')));
  assert.strictEqual(fs.readFileSync(cmdFile(target, 'gone'), 'utf8'), 'edited by me');
  assert.ok(res.commands.kept.some((k) => k.includes('/gone') && k.includes('no longer shipped')));
  assert.deepStrictEqual(Object.keys(readManifest(target).commands).sort(), ['kit', 'next']);
});

t('uninstall --all removes unedited tracked commands, keeps an edited one, and drops the empty folder', () => {
  const lib = commandsLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  fs.writeFileSync(cmdFile(target, 'kit'), 'edited by me');
  const res = doUninstall({ library: lib, root: target, all: true, skills: [] });
  assert.ok(res.removed.some((r) => r.endsWith('commands/next.md')));
  assert.ok(res.kept.some((k) => k.includes('kit.md') && k.includes('edited')));
  assert.ok(!fs.existsSync(cmdFile(target, 'next')));
  assert.strictEqual(fs.readFileSync(cmdFile(target, 'kit'), 'utf8'), 'edited by me');
});

t('uninstalling one skill removes only the commands that needed it', () => {
  const lib = commandsLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope', 'code-audit'] });
  assert.ok(fs.existsSync(cmdFile(target, 'audit')));
  doUninstall({ library: lib, root: target, skills: ['code-audit'] });
  assert.ok(!fs.existsSync(cmdFile(target, 'audit')));
  assert.ok(fs.existsSync(cmdFile(target, 'next')));
});

t('Codex gets no command folder', () => {
  const lib = commandsLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'codex', skills: ['skill-scope'] });
  assert.ok(!fs.existsSync(path.join(target, '.agents', 'commands')));
});

t('every real command resolves to a skill or has a fallback entry', () => {
  const { listCommands } = require('../skills/meta/install-kit.cli.js');
  const cmds = listCommands(path.join(__dirname, '..'));
  assert.ok(cmds.length >= 18);
  const names = cmds.map((c) => c.name);
  for (const n of ['next', 'audit', 'version-bump', 'kit', 'eta', 'wrap-up']) assert.ok(names.includes(n), n);
  assert.strictEqual(cmds.find((c) => c.name === 'audit').needs, 'code-audit');
  assert.strictEqual(cmds.find((c) => c.name === 'kit').needs, 'skill-scope'); // its lookup script ships with skill-scope, like /next
});

t('a multi-kind command (/audit) lists every skill it can use and installs when any one of them is present', () => {
  const { listCommands } = require('../skills/meta/install-kit.cli.js');
  const cmds = listCommands(path.join(__dirname, '..'));
  const audit = cmds.find((c) => c.name === 'audit');
  for (const n of ['code-audit', 'security-audit', 'implicit-state-audit', 'memory-gardener', 'invariants', 'modern-web']) assert.ok(audit.needsAny.includes(n), n);
  assert.deepStrictEqual(cmds.find((c) => c.name === 'figma').needsAny, ['figma-code']);
});

// ---- What's new: CHANGELOG sections newer than the project's lastSeen ----
const CL = (...sections) => '# Changelog\n\n' + sections.join('\n');
const SEC_A = '## 2026-11-03\n\n### Added\n- First thing added. More detail that should not appear.\n- Second thing.\n\n### Fixed\n- A bug was fixed.\n';
const SEC_B = '## 2026-11-02\n\n### Changed\n- Something changed.\n';
const SEC_C = '## 2026-10-27\n\n### Added\n- Old feature.\n';
t('parseChangelog gives date, section and the first sentence of each bullet', () => {
  const { parseChangelog } = require('../skills/meta/install-kit.cli.js');
  const e = parseChangelog(CL(SEC_A, SEC_B));
  assert.deepStrictEqual(e.map((x) => [x.date, x.kind, x.headline]), [
    ['2026-11-03', 'Added', 'First thing added.'], ['2026-11-03', 'Added', 'Second thing.'],
    ['2026-11-03', 'Fixed', 'A bug was fixed.'], ['2026-11-02', 'Changed', 'Something changed.'],
  ]);
});
t('install records lastSeen; an immediate update reports nothing new; a newer section is reported once', () => {
  const lib = commandsLibrary(), target = tmp();
  write(lib, 'CHANGELOG.md', CL(SEC_B, SEC_C));
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  assert.strictEqual(readManifest(target).lastSeen, '2026-11-02');
  let res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.deepStrictEqual(res.whatsNew.entries, []);
  assert.strictEqual(res.whatsNew.baseline, false);
  write(lib, 'CHANGELOG.md', CL(SEC_A, SEC_B, SEC_C));
  res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.strictEqual(res.whatsNew.since, '2026-11-02');
  assert.strictEqual(res.whatsNew.latest, '2026-11-03');
  assert.strictEqual(res.whatsNew.entries.length, 3);
  assert.strictEqual(readManifest(target).lastSeen, '2026-11-03');
  assert.deepStrictEqual(doUpdate({ library: lib, root: target, all: true, skills: [] }).whatsNew.entries, []);
});
t('a project with no lastSeen gets the newest two dated sections and a baseline flag', () => {
  const lib = commandsLibrary(), target = tmp();
  write(lib, 'CHANGELOG.md', CL(SEC_A, SEC_B, SEC_C));
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  const m = readManifest(target); delete m.lastSeen; require('../skills/meta/install-kit.cli.js').writeManifest(target, m);
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.strictEqual(res.whatsNew.baseline, true);
  assert.deepStrictEqual([...new Set(res.whatsNew.entries.map((x) => x.date))], ['2026-11-03', '2026-11-02']);
});
t('a library with no CHANGELOG.md reports no whatsNew and still updates', () => {
  const lib = commandsLibrary(), target = tmp();
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.strictEqual(res.whatsNew, undefined);
});
t('more than 12 new entries are capped with a count of the rest', () => {
  const lib = commandsLibrary(), target = tmp();
  write(lib, 'CHANGELOG.md', CL(SEC_C));
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['skill-scope'] });
  const many = '## 2026-11-05\n\n### Added\n' + Array.from({ length: 15 }, (_, i) => '- Item ' + i + '.').join('\n') + '\n';
  write(lib, 'CHANGELOG.md', CL(many, SEC_C));
  const res = doUpdate({ library: lib, root: target, all: true, skills: [] });
  assert.strictEqual(res.whatsNew.entries.length, 12);
  assert.strictEqual(res.whatsNew.more, 3);
});
t('mergeHooks retires the old skill-scope hooks and leaves every other hook alone', () => {
  const target = tmp();
  const p = path.join(target, '.claude', 'settings.json');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const mine = { hooks: [{ type: 'command', command: 'echo mine' }] };
  fs.writeFileSync(p, JSON.stringify({ model: 'x', hooks: {
    SessionStart: [{ hooks: [{ type: 'command', command: 'node .claude/skills/skill-scope/auto.js apply --quiet || true' }] }, mine],
    UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'node .claude/skills/skill-scope/auto.js apply --add-only --quiet "x" || true' }] }],
  } }));
  const res = mergeHooks(target, []);
  assert.deepStrictEqual(res.retired.sort(), ['SessionStart', 'UserPromptSubmit']);
  const after = JSON.parse(fs.readFileSync(p, 'utf8'));
  assert.deepStrictEqual(after.hooks.SessionStart, [mine]);
  assert.strictEqual(after.hooks.UserPromptSubmit, undefined);
  assert.strictEqual(after.model, 'x');
  assert.deepStrictEqual(mergeHooks(target, []).retired, []);
});

// ---- gaps found by `invariants probe` on install-kit.cli.js ----
const { spawnSync: spawnCli } = require('node:child_process');
const CLI_JS = path.join(__dirname, '..', 'skills', 'meta', 'install-kit.cli.js');
// Every CLI run gets a stand-in claude command and its own config folder: no test may touch the real Claude settings.
const FAKE_CLAUDE = path.join(__dirname, 'fake-claude.cjs');
const runCli = (args, env = {}, input = '') => spawnCli(process.execPath, [CLI_JS, ...args], { encoding: 'utf8', input, env: { ...process.env, AI_DEV_KIT_HOME: tmp(), AI_DEV_KIT_CLAUDE_BIN: FAKE_CLAUDE, CLAUDE_CONFIG_DIR: tmp(), ...env } });

t('flag values are validated: --company-defaults, --usage and --usage-notify take only their words', () => {
  const root = tmp();
  for (const bad of [['--company-defaults', 'bogus'], ['--usage', 'maybe'], ['--usage-notify', 'bogus']]) assert.strictEqual(runCli(['company', 'status', '--root', root, ...bad]).status, 2, bad.join(' '));
  for (const good of [['--company-defaults', 'keep'], ['--company-defaults', 'drop'], ['--company-defaults', 'auto'], ['--usage', 'on'], ['--usage', 'off'], ['--usage-notify', 'on']]) assert.notStrictEqual(runCli(['company', 'status', '--root', root, ...good]).status, 2, good.join(' '));
});

t('--dry-run is refused outside the company and signature commands, and allowed there', () => {
  const root = tmp();
  assert.strictEqual(runCli(['install', '--yes', '--root', root, '--dry-run']).status, 2);
  assert.notStrictEqual(runCli(['signature', 'show', '--root', root, '--dry-run']).status, 2);
  assert.notStrictEqual(runCli(['company', 'status', '--root', root, '--dry-run']).status, 2);
});

t('usage errors: signature without an action, alias or root, mods or company without a root', () => {
  const root = tmp();
  assert.strictEqual(runCli(['signature', '--root', root]).status, 2);
  assert.strictEqual(runCli(['signature', 'set', '--root', root]).status, 2);
  assert.strictEqual(runCli(['signature', 'wrong', '--root', root]).status, 2);
  assert.strictEqual(runCli(['signature', 'show']).status, 2);
  assert.strictEqual(runCli(['mods']).status, 2);
  assert.strictEqual(runCli(['company', 'status']).status, 2);
  assert.strictEqual(runCli(['signature', 'show', '--root', root]).status, 0);
});

t('usage tracking config: only the keys given change, and a stored false stays false', () => {
  const home = tmp(); const prev = process.env.AI_DEV_KIT_HOME; process.env.AI_DEV_KIT_HOME = home;
  try {
    const { setUsageTracking } = require('../skills/meta/install-kit.cli.js');
    const file = path.join(home, '.ai-dev-kit', 'usage', 'config.json');
    write(home, '.ai-dev-kit/usage/config.json', JSON.stringify({ track: false, notify: true }));
    const a = setUsageTracking(undefined, 'off');
    assert.deepStrictEqual({ track: a.track, notify: a.notify }, { track: false, notify: false });
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { track: false, notify: false });
    const b = setUsageTracking('on');
    assert.deepStrictEqual({ track: b.track, notify: b.notify }, { track: true, notify: false });
    fs.unlinkSync(file);
    const c = setUsageTracking(undefined, 'on');
    assert.deepStrictEqual({ track: c.track, notify: c.notify }, { track: true, notify: true });
    assert.strictEqual(setUsageTracking(), undefined);
  } finally { if (prev === undefined) delete process.env.AI_DEV_KIT_HOME; else process.env.AI_DEV_KIT_HOME = prev; }
});

t('ai backends: a feature already in ai-backends.json is kept unless --force; other features merge in', () => {
  const lib = path.join(__dirname, '..'); const root = tmp(); write(root, 'package.json', '{}');
  const inst = (...extra) => runCli(['install', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'implicit-state-audit,plan-first', '--yes', ...extra]);
  const cfg = () => JSON.parse(fs.readFileSync(path.join(root, '.claude', 'ai-backends.json'), 'utf8'));
  assert.strictEqual(inst('--ai', 'review=code+ollama').status, 0); assert.deepStrictEqual(cfg(), { review: ['code', 'ollama'] });
  inst('--ai', 'review=unified'); assert.deepStrictEqual(cfg().review, ['code', 'ollama'], 'kept without --force');
  inst('--ai', 'goldfish=kaggle+unified'); assert.deepStrictEqual(cfg(), { review: ['code', 'ollama'], goldfish: ['kaggle', 'unified'] }, 'a new feature merges in');
  inst('--ai', 'review=unified+code', '--force'); assert.deepStrictEqual(cfg().review, ['code', 'unified'], 'replaced with --force, in the fixed order');
  inst('--ai', 'goldfish=none', '--force'); assert.deepStrictEqual(cfg().goldfish, [], 'none means an empty list');
});

t('ai backends: tests=... is written when test-run is installed and ships the shared module beside it', () => {
  const lib = path.join(__dirname, '..'); const root = tmp(); write(root, 'package.json', '{}');
  const r = runCli(['install', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'test-run', '--yes', '--ai', 'tests=ollama+unified']);
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, '.claude', 'ai-backends.json'), 'utf8')), { tests: ['ollama', 'unified'] });
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'test-run', 'backends.js')), 'backends.js installed next to cli.js');
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'test-run', 'cli.js')));
});

t('ai backends: image=unified is written for mcp-manager and the server ships the shared module beside it', () => {
  const lib = path.join(__dirname, '..'); const root = tmp(); write(root, 'package.json', '{}');
  const r = runCli(['install', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'mcp-manager:image-gen', '--yes', '--ai', 'image=unified']);
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, '.claude', 'ai-backends.json'), 'utf8')), { image: ['unified'] });
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'mcp-manager', 'backends.js')), 'backends.js installed next to image-gen.js');
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'mcp-manager', 'image-gen.js')));
});

t('ai backends: coding=... is written for kaggle and the add-on ships the shared module beside it', () => {
  const lib = path.join(__dirname, '..'); const root = tmp(); write(root, 'package.json', '{}');
  const r = runCli(['install', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'kaggle', '--yes', '--ai', 'coding=unified+kaggle']);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, '.claude', 'ai-backends.json'), 'utf8')), { coding: ['kaggle', 'unified'] });
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'kaggle', 'backends.js')), 'backends.js installed next to cli.js');
  assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', 'kaggle', 'cli.js')));
});

t('variants: the installed kaggle text follows the coding answer, and update re-renders when the answer changes', () => {
  const lib = path.join(__dirname, '..'); const root = tmp(); write(root, 'package.json', '{}');
  const body = () => fs.readFileSync(path.join(root, '.claude', 'skills', 'kaggle', 'SKILL.md'), 'utf8');
  const inst = (...extra) => runCli(['install', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'kaggle', '--yes', ...extra]);
  assert.strictEqual(inst('--ai', 'coding=unified').status, 0);
  assert.ok(!/pip install kaggle/.test(body()) && /UNIFIED_API_KEY/.test(body()), 'unified only: no Kaggle setup steps');
  assert.ok(!/<!--/.test(body()), 'no marker is left in the installed file');
  const upd = (...extra) => runCli(['update', '--library', lib, '--root', root, ...extra]);
  assert.strictEqual(upd().status, 0);
  assert.ok(!/pip install kaggle/.test(body()), 'an update with the same answers keeps the same text');
  assert.strictEqual(inst('--ai', 'coding=kaggle', '--force').status, 0);
  assert.ok(/pip install kaggle/.test(body()) && !/Who writes the code/.test(body()), 'kaggle only: the setup steps are back, the router section is not');
  assert.strictEqual(inst('--ai', 'coding=kaggle+unified', '--force').status, 0);
  assert.ok(/pip install kaggle/.test(body()) && /Who writes the code/.test(body()), 'both: everything');
});

t('ai backends: a feature whose skill is not installed is not written', () => {
  const lib = path.join(__dirname, '..'); const root = tmp(); write(root, 'package.json', '{}');
  const r = runCli(['install', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'implicit-state-audit', '--yes', '--ai', 'goldfish=unified']);
  assert.strictEqual(r.status, 0);
  assert.ok(!fs.existsSync(path.join(root, '.claude', 'ai-backends.json')));
});

t('numbered prompts: numbers outside 1..N are refused with a hint, in-range ones accepted', () => {
  const code = "const c=require(process.argv[1]).__testApi;const ch=[{title:'a',value:'A'},{title:'b',value:'B'},{title:'c',value:'C'}];c.askMultiselect('Pick',ch).then(v=>{console.log('RESULT '+JSON.stringify(v));process.exit(0)})";
  const r = spawnCli(process.execPath, ['-e', code, CLI_JS], { encoding: 'utf8', input: '4\n0\n1,3\n' });
  assert.ok(r.stdout.includes('RESULT ["A","C"]'), r.stdout + r.stderr);
  assert.strictEqual(r.stdout.split('from 1 to 3').length - 1, 2, 'two refusals: 4 and 0');
});

t('--active-standards all keeps every standards row, a list keeps only those, none drops them', () => {
  const lib = path.join(__dirname, '..');
  const size = (...extra) => {
    const root = tmp(); write(root, 'package.json', '{}');
    const r = runCli(['install', '--yes', '--standards', '--library', lib, '--root', root, '--tool', 'claude', '--skills', 'handover', ...extra]);
    assert.strictEqual(r.status, 0, r.stderr);
    return fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8').length;
  };
  const dflt = size(), all = size('--active-standards', 'all'), css = size('--active-standards', 'css'), none = size('--active-standards', 'none');
  assert.strictEqual(all, dflt, 'all is the default');
  assert.ok(all > css && css > none, [all, css, none].join(' > '));
});

t('batchMod reads enabledPlugins: on, explicitly off, and missing', () => {
  const { batchMod } = require('../skills/meta/install-kit.cli.js');
  const cfg = tmp(), root = tmp(), old = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = cfg;
  try {
    assert.strictEqual(batchMod(root, null, false).enabled, false);
    write(root, '.claude/settings.json', JSON.stringify({ enabledPlugins: { 'batch@ai-dev-kit-mods': false } }));
    assert.strictEqual(batchMod(root, null, false).enabled, false);
    write(root, '.claude/settings.json', JSON.stringify({ enabledPlugins: { 'batch@ai-dev-kit-mods': true } }));
    const on = batchMod(root, null, false);
    assert.strictEqual(on.enabled, true);
    assert.match(on.warning, /session-budget/);
    assert.strictEqual(batchMod(root, null, true).warning, undefined);
    write(root, '.claude/settings.json', JSON.stringify({ model: 'x' }));
    assert.strictEqual(batchMod(root, null, false).enabled, false);
  } finally { if (old === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = old; }
});

t('parseChangelog keeps a 160-character headline whole and shortens a 161-character one', () => {
  const { parseChangelog } = require('../skills/meta/install-kit.cli.js');
  const mk = (n) => '## 2026-11-03\n\n### Added\n\n- ' + 'a'.repeat(n) + '\n';
  assert.strictEqual(parseChangelog(mk(160))[0].headline, 'a'.repeat(160));
  assert.strictEqual(parseChangelog(mk(161))[0].headline, 'a'.repeat(157) + '...');
});

t('comment-style installs untouched when no level is given and no copy exists', () => {
  const lib = commandsLibrary(), target = tmp();
  write(lib, 'skills/standards/comment-style.md', '---\nname: comment-style\n---\n# comment-style\n**Active level: none**\n');
  doInstall({ library: lib, root: target, tool: 'claude', skills: ['comment-style'] });
  assert.match(fs.readFileSync(path.join(target, '.claude/skills/comment-style/SKILL.md'), 'utf8'), /Active level: none/);
});

const runApi = (body, input) => {
  const code = "const c=require(process.argv[1]).__testApi;(async()=>{" + body + "})().then(()=>process.exit(0))";
  return spawnCli(process.execPath, ['-e', code, CLI_JS], { encoding: 'utf8', input });
};

t('company question: Enter means No, and the flow stops without asking more', () => {
  const root = tmp();
  const r = runApi("const a={root:" + JSON.stringify(root) + "};await c.askCompany(a,true);console.log('RESULT '+JSON.stringify(a));", '\n');
  assert.ok(r.stdout.includes('"company":false') || !r.stdout.includes('"company":true'), r.stdout + r.stderr);
  assert.ok(!/Folder to copy/.test(r.stdout), r.stdout);
});

t('company already chosen with --company still asks for the folder, and a scripted call with a root turns it on, but a bare one returns at once', () => {
  const root = tmp();
  const yes = runApi("const a={root:" + JSON.stringify(root) + ",company:true};await c.askCompany(a,true);console.log('RESULT '+JSON.stringify(a));", '\n1\n');
  assert.match(yes.stdout, /Folder to copy/, yes.stdout + yes.stderr);
  const bare = runApi("const a={};await c.askCompany(a,false);console.log('RESULT '+JSON.stringify(a));", '');
  assert.ok(bare.stdout.includes('RESULT {}'), bare.stdout + bare.stderr);
  const scripted = runApi("const a={root:" + JSON.stringify(root) + "};await c.askCompany(a,false);console.log('RESULT '+JSON.stringify(a));", '\n1\n');
  assert.match(scripted.stdout, /"company":true/, scripted.stdout);
});

t('menu rows shorten a purpose longer than 80 characters to 79 plus an ellipsis, and leave 80 whole', () => {
  const run = (n) => {
    const r = runApi("console.log('R '+JSON.stringify(c.skillChoices({alpha:{}},{alpha:'x'.repeat(" + n + ")})[0].title));", '');
    return r.stdout.split('R ')[1];
  };
  assert.ok(run(80).includes('x'.repeat(80)) && !run(80).includes('…'));
  const long = run(81);
  assert.ok(long.includes('x'.repeat(79) + '…') && !long.includes('x'.repeat(80)));
});

const LIBRARY = path.join(__dirname, '..');
const talk = (args, root, input = '', env = {}) => runCli([...args, '--library', LIBRARY, '--root', root, '--tool', 'claude'], { AI_DEV_KIT_INTERACTIVE: '1', ...env }, input);
const project = () => { const r = tmp(); write(r, 'package.json', '{}'); write(r, 'CLAUDE.md', '# mine\n'); return r; };

t('prompt flow: an existing CLAUDE.md is asked about only with standards, and the flag answers it', () => {
  const none = talk(['install', '--skills', 'handover'], project());
  assert.ok(!/already exists in this project/.test(none.stdout), none.stdout);
  const asked = talk(['install', '--skills', 'handover', '--standards'], project());
  assert.match(asked.stdout, /CLAUDE\.md already exists in this project:/);
  const flagged = talk(['install', '--skills', 'handover', '--standards', '--existing-protocol', 'append'], project());
  assert.ok(!/already exists in this project/.test(flagged.stdout), flagged.stdout);
  const r = project();
  talk(['install', '--skills', 'handover', '--standards', '--existing-protocol', 'append'], r);
  assert.ok(fs.readFileSync(path.join(r, 'CLAUDE.md'), 'utf8').includes('# mine'), 'append keeps the old text');
  const rep = project();
  talk(['install', '--skills', 'handover', '--standards'], rep, '\n\n\n\n\n\n');
  assert.ok(fs.existsSync(path.join(rep, 'CLAUDE.md.bak')) || fs.readdirSync(rep).some((f) => /\.bak$/.test(f)), 'default answer replaces and keeps a .bak');
});

t('prompt flow: the context code is asked only when standards are on and no code was given', () => {
  const ask = (...extra) => talk(['install', '--skills', 'handover', ...extra, '--existing-protocol', 'replace'], project()).stdout;
  assert.match(ask('--standards'), /Context code/);
  assert.ok(!/Context code/.test(ask('--standards', '--context-code', 'ZZ')));
  assert.ok(!/Context code/.test(ask()));
});

t('prompt flow: update asks which skills only when some are installed and none were named', () => {
  const r = project();
  assert.ok(!/Apply update to:/.test(talk(['update'], r).stdout), 'nothing tracked: no question');
  runCli(['install', '--yes', '--library', LIBRARY, '--root', r, '--tool', 'claude', '--skills', 'handover']);
  assert.match(talk(['update'], r, '1\n').stdout, /Apply update to:/);
  assert.ok(!/Apply update to:/.test(talk(['update', '--all'], r).stdout));
  assert.ok(!/Apply update to:/.test(talk(['update', '--skills', 'handover'], r).stdout));
  assert.match(talk(['update'], r, '2\n').stdout, /Which skills to update\?/);
  assert.ok(!/Apply unarchive to:/.test(talk(['unarchive'], r).stdout), 'nothing archived: no question');
});

t('colour: on in a forced interactive run, off with NO_COLOR', () => {
  const on = talk(['install', '--skills', 'handover'], project());
  assert.ok(on.stdout.includes('\x1b['), 'escape codes expected');
  const off = talk(['install', '--skills', 'handover'], project(), '', { NO_COLOR: '1' });
  assert.ok(!off.stdout.includes('\x1b['), 'NO_COLOR removes them');
});

t('batch mod: on and off call the claude command with the right action and report its result', () => {
  const { batchMod } = require('../skills/meta/install-kit.cli.js');
  const stub = path.join(tmp(), 'fake-claude.js');
  fs.writeFileSync(stub, "const a=process.argv.slice(2);require('fs').appendFileSync(process.env.STUB_LOG,a.join(' ')+'\\n');if(process.env.STUB_FAIL){console.error('boom');process.exit(3)}");
  const log = path.join(tmp(), 'log.txt');
  const old = { b: process.env.AI_DEV_KIT_CLAUDE_BIN, l: process.env.STUB_LOG, f: process.env.STUB_FAIL, c: process.env.CLAUDE_CONFIG_DIR };
  process.env.AI_DEV_KIT_CLAUDE_BIN = stub; process.env.STUB_LOG = log; process.env.CLAUDE_CONFIG_DIR = tmp();
  try {
    const root = tmp();
    const on = batchMod(root, null, true, 'on');
    assert.strictEqual(on.action, 'install'); assert.strictEqual(on.ok, true);
    const off = batchMod(root, null, true, 'off');
    assert.strictEqual(off.action, 'uninstall'); assert.strictEqual(off.ok, true);
    assert.deepStrictEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['plugin install batch@ai-dev-kit-mods --scope project', 'plugin uninstall batch@ai-dev-kit-mods --scope project']);
    process.env.STUB_FAIL = '1';
    const bad = batchMod(root, null, true, 'on');
    assert.strictEqual(bad.ok, false); assert.strictEqual(bad.error, 'boom');
    assert.strictEqual(batchMod(root, null, true).action, undefined);
    assert.match(batchMod(root, null, true).hint, /marketplace add/);
  } finally {
    for (const [k, v] of [['AI_DEV_KIT_CLAUDE_BIN', old.b], ['STUB_LOG', old.l], ['STUB_FAIL', old.f], ['CLAUDE_CONFIG_DIR', old.c]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

t('web-digest mod: refuses without the skill, installs and verifies with it, loud on failure, off removes it', () => {
  const { webDigestMod } = require('../skills/meta/install-kit.cli.js');
  const stub = path.join(tmp(), 'fake-claude.js');
  fs.writeFileSync(stub, [
    "const fs=require('fs'),path=require('path');const a=process.argv.slice(2);fs.appendFileSync(process.env.STUB_LOG,a.join(' ')+'\\n');",
    "if(process.env.STUB_FAIL){console.error('boom');process.exit(3)}",
    "if(a[0]==='plugin'&&a[1]==='install'&&!process.env.STUB_NOENABLE){const f=path.join(process.cwd(),'.claude','settings.json');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify({enabledPlugins:{[a[2]]:true}}))}",
    "if(a[0]==='plugin'&&a[1]==='uninstall'){const f=path.join(process.cwd(),'.claude','settings.json');try{fs.rmSync(f)}catch{}}",
  ].join('\n'));
  const log = path.join(tmp(), 'log.txt');
  const keys = ['AI_DEV_KIT_CLAUDE_BIN', 'STUB_LOG', 'STUB_FAIL', 'STUB_NOENABLE', 'CLAUDE_CONFIG_DIR', 'AI_DEV_KIT_HOME'];
  const old = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  process.env.AI_DEV_KIT_CLAUDE_BIN = stub; process.env.STUB_LOG = log; process.env.CLAUDE_CONFIG_DIR = tmp(); process.env.AI_DEV_KIT_HOME = tmp();
  try {
    const root = tmp();
    const none = webDigestMod(root, null, ['handover'], 'on');
    assert.strictEqual(none.ok, false); assert.match(none.error, /web-digest skill is not installed/);
    assert.ok(!fs.existsSync(log), 'nothing is run when the skill is missing');
    const on = webDigestMod(root, null, ['web-digest'], 'on');
    assert.strictEqual(on.ok, true, on.error); assert.strictEqual(on.enabled, true);
    assert.match(on.tools, /Obscura is not installed/);
    const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
    assert.ok(lines.some((l) => /^plugin marketplace add /.test(l)) && lines.includes('plugin install web-digest@ai-dev-kit-mods --scope project'), lines.join(' | '));
    assert.strictEqual(webDigestMod(root, null, ['web-digest']).enabled, true, 'a read-only call sees it enabled');
    assert.match(webDigestMod(root, null, ['handover']).warning, /does nothing/);
    const off = webDigestMod(root, null, ['web-digest'], 'off');
    assert.strictEqual(off.ok, true); assert.strictEqual(off.enabled, false);
    process.env.STUB_NOENABLE = '1';
    const dead = webDigestMod(tmp(), null, ['web-digest'], 'on');
    assert.strictEqual(dead.ok, false); assert.match(dead.error, /not enabled in settings\.json after the install/);
    delete process.env.STUB_NOENABLE; process.env.STUB_FAIL = '1';
    const bad = webDigestMod(tmp(), null, ['web-digest'], 'on');
    assert.strictEqual(bad.ok, false); assert.ok(bad.error);
  } finally {
    for (const k of keys) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; }
  }
});

t('web-search mod: same pairing rules, and says so when the router key is missing', () => {
  const { webSearchMod } = require('../skills/meta/install-kit.cli.js');
  const stub = path.join(tmp(), 'fake-claude.js');
  fs.writeFileSync(stub, [
    "const fs=require('fs'),path=require('path');const a=process.argv.slice(2);fs.appendFileSync(process.env.STUB_LOG,a.join(' ')+'\\n');",
    "if(a[0]==='plugin'&&a[1]==='install'){const f=path.join(process.cwd(),'.claude','settings.json');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify({enabledPlugins:{[a[2]]:true}}))}",
    "if(a[0]==='plugin'&&a[1]==='uninstall'){try{fs.rmSync(path.join(process.cwd(),'.claude','settings.json'))}catch{}}",
  ].join('\n'));
  const log = path.join(tmp(), 'log.txt');
  const keys = ['AI_DEV_KIT_CLAUDE_BIN', 'STUB_LOG', 'CLAUDE_CONFIG_DIR', 'AI_DEV_KIT_HOME', 'UNIFIED_API_KEY'];
  const old = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  process.env.AI_DEV_KIT_CLAUDE_BIN = stub; process.env.STUB_LOG = log; process.env.CLAUDE_CONFIG_DIR = tmp(); delete process.env.UNIFIED_API_KEY;
  const home = tmp(); process.env.AI_DEV_KIT_HOME = home;
  try {
    const root = tmp();
    const none = webSearchMod(root, null, ['handover'], 'on');
    assert.strictEqual(none.ok, false); assert.match(none.error, /web-search skill is not installed/);
    const on = webSearchMod(root, null, ['web-search'], 'on');
    assert.strictEqual(on.ok, true, on.error); assert.strictEqual(on.enabled, true);
    assert.match(on.tools, /No UNIFIED_API_KEY/);
    assert.ok(fs.readFileSync(log, 'utf8').includes('plugin install web-search@ai-dev-kit-mods --scope project'));
    fs.writeFileSync(path.join(home, '.env'), 'UNIFIED_API_KEY=abc123\n'); // AI_DEV_KIT_HOME is the kit folder itself, as in the scripts
    assert.strictEqual(webSearchMod(root, null, ['web-search']).tools, undefined, 'a key in the .env file counts');
    const off = webSearchMod(root, null, ['web-search'], 'off');
    assert.strictEqual(off.ok, true); assert.strictEqual(off.enabled, false);
  } finally {
    for (const k of keys) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; }
  }
});

t('web-search sifter: the choice is written once to web-search.json (merged, not replaced) and warns without a key', () => {
  const { setWebSearchSift } = require('../skills/meta/install-kit.cli.js');
  const keys = ['AI_DEV_KIT_HOME', 'UNIFIED_API_KEY'];
  const old = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const home = tmp(); process.env.AI_DEV_KIT_HOME = home; delete process.env.UNIFIED_API_KEY;
  try {
    const a = setWebSearchSift('router');
    assert.strictEqual(a.file, path.join(home, 'web-search.json'));
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(a.file, 'utf8')), { sift: 'router' });
    assert.match(a.warning, /UNIFIED_API_KEY/);
    fs.writeFileSync(a.file, JSON.stringify({ sift: 'router', other: 1 }));
    const b = setWebSearchSift('off');
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(b.file, 'utf8')), { sift: 'off', other: 1 });
    assert.strictEqual(b.warning, undefined);
    process.env.UNIFIED_API_KEY = 'k';
    assert.strictEqual(setWebSearchSift('router').warning, undefined);
  } finally {
    for (const k of keys) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; }
  }
});

t('the manifest and archive helpers are re-exported from skill-scope.move', () => {
  const me = require('../skills/meta/install-kit.cli.js'), mv = require('../skills/meta/skill-scope.move.js');
  for (const k of ['readManifest', 'writeManifest', 'doArchive', 'doUnarchive']) { assert.strictEqual(typeof me[k], 'function', k); assert.strictEqual(me[k], mv[k], k); assert.ok(Object.keys(me).includes(k), k + ' is enumerable'); }
});

t('install with usage tracking on also installs and enables the feature-usage mod, with no step left for the AI', () => {
  const root = project(), cfg = tmp(), log = path.join(tmp(), 'claude.log');
  const r = runCli(['install', '--yes', '--library', LIBRARY, '--root', root, '--tool', 'claude', '--skills', 'handover', '--usage', 'on', '--usage-notify', 'on', '--json'], { CLAUDE_CONFIG_DIR: cfg, FAKE_CLAUDE_LOG: log });
  assert.strictEqual(r.status, 0, r.stderr);
  const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
  assert.strictEqual(lines[0], 'plugin marketplace add ' + path.join(LIBRARY, 'mods'));
  assert.strictEqual(lines[1], 'plugin install feature-usage@ai-dev-kit-mods --scope user');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(cfg, 'settings.json'), 'utf8')).enabledPlugins['feature-usage@ai-dev-kit-mods'], true);
  const out = JSON.parse(r.stdout).usage;
  assert.strictEqual(out.mod, 'installed'); assert.strictEqual(out.notify, true);
  assert.match(r.stderr, /next Claude Code session/);
});

t('usage tracking: nothing is run when the mod is already enabled, or when tracking is off or not asked about', () => {
  const root = project(), cfg = tmp(), log = path.join(tmp(), 'claude.log');
  fs.writeFileSync(path.join(cfg, 'settings.json'), JSON.stringify({ enabledPlugins: { 'feature-usage@ai-dev-kit-mods': true } }));
  const base = ['install', '--yes', '--library', LIBRARY, '--root', root, '--tool', 'claude', '--skills', 'handover'];
  const on = JSON.parse(runCli([...base, '--usage', 'on', '--json'], { CLAUDE_CONFIG_DIR: cfg, FAKE_CLAUDE_LOG: log }).stdout).usage;
  assert.strictEqual(on.mod, 'enabled');
  runCli([...base, '--usage', 'off'], { CLAUDE_CONFIG_DIR: tmp(), FAKE_CLAUDE_LOG: log });
  runCli(base, { CLAUDE_CONFIG_DIR: tmp(), FAKE_CLAUDE_LOG: log });
  assert.ok(!fs.existsSync(log), 'claude was never called');
});

t('usage tracking: a failed install says so loudly, names the commands to run by hand, and exits 1 (never a success-shaped exit 0)', () => {
  for (const mode of ['marketplace', 'install', 'silent']) {
    const r = runCli(['install', '--yes', '--library', LIBRARY, '--root', project(), '--tool', 'claude', '--skills', 'handover', '--usage', 'on', '--json'], { CLAUDE_CONFIG_DIR: tmp(), FAKE_CLAUDE_FAIL: mode });
    assert.strictEqual(r.status, 1, mode + ' ' + r.stderr);
    assert.match(r.stderr, /feature-usage mod NOT installed/, mode);
    const u = JSON.parse(r.stdout).usage;
    assert.strictEqual(u.mod, 'failed', mode);
    assert.match(u.warning, /claude plugin marketplace add ".*mods" then claude plugin install feature-usage@ai-dev-kit-mods --scope user/, mode);
    assert.match(r.stderr, /Run: claude plugin marketplace add/, mode);
  }
});
