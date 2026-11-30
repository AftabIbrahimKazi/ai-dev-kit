// A skill marked `command-only: true` installs as GUIDE.md so it adds no second entry to the slash menu next to its command.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { listSkills, installOneSkill } = require('../skills/meta/install-kit.cli.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cmdonly-'));
const write = (root, rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

t('command-only skill installs GUIDE.md without frontmatter and removes a stale SKILL.md', () => {
  const lib = tmp(); const dest = tmp();
  write(lib, 'skills/addons/tool.md', '---\nname: tool\ncommand-only: true\ndescription: Opt-in. A tool.\n---\n# Tool guide\nbody\n');
  write(lib, 'skills/addons/plain.md', '---\nname: plain\ndescription: A plain skill.\n---\n# Plain\n');
  write(dest, 'tool/SKILL.md', 'old install');
  const catalog = listSkills(lib);
  installOneSkill(lib, dest, catalog, 'tool', {});
  installOneSkill(lib, dest, catalog, 'plain', {});
  assert.ok(!fs.existsSync(path.join(dest, 'tool', 'SKILL.md')), 'SKILL.md must be gone');
  const guide = fs.readFileSync(path.join(dest, 'tool', 'GUIDE.md'), 'utf8');
  assert.ok(guide.startsWith('# Tool guide'), guide);
  assert.ok(fs.existsSync(path.join(dest, 'plain', 'SKILL.md')), 'a normal skill still gets SKILL.md');
});
