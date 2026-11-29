#!/usr/bin/env node
// Compares the doc site's lists with the kit, so a stale site is found by a script, not by reading.
// Run from the site worktree (<kit>/site/ai-dev-kit-doc-site):
//   node .claude/skills/doc-site-sync/check.js [--kit <kit checkout>]   exit 1 when anything differs.
const fs = require('fs');
const path = require('path');

const site = path.resolve(__dirname, '..', '..', '..');
const i = process.argv.indexOf('--kit');
const root = i > 0 ? path.resolve(process.argv[i + 1]) : path.resolve(site, '..', '..');
const content = path.join(site, 'src', 'content');
if (!fs.existsSync(content)) { console.error('not inside the site branch: ' + content + ' is missing'); process.exit(2); }
if (!fs.existsSync(path.join(root, 'skills', 'commands'))) { console.error('kit checkout not found at ' + root + ' (pass --kit <path>)'); process.exit(2); }

const read = (f) => fs.readFileSync(path.join(content, f), 'utf8');
const list = (dir, strip) => fs.readdirSync(dir).filter((f) => strip.test(f)).map((f) => f.replace(strip, '')).sort();
const partsOf = (slug) => {
  const m = read('modules.ts').match(new RegExp('slug: "' + slug + '"[\\s\\S]*?parts: \\[([\\s\\S]*?)\\]'));
  return m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]).sort() : [];
};
let bad = 0;
const diff = (what, kit, onSite) => {
  const missing = kit.filter((x) => !onSite.includes(x));
  const extra = onSite.filter((x) => !kit.includes(x));
  if (missing.length || extra.length) { bad++; console.log('DIFF ' + what + (missing.length ? '  missing on site: ' + missing.join(', ') : '') + (extra.length ? '  not in the kit: ' + extra.join(', ') : '')); }
  else console.log('ok   ' + what + ' (' + kit.length + ')');
};

const cmds = list(path.join(root, 'skills', 'commands'), /\.md$/);
diff('commands', cmds, partsOf('commands'));
diff('mods', fs.readdirSync(path.join(root, 'mods')).filter((d) => fs.existsSync(path.join(root, 'mods', d, '.claude-plugin'))).sort(), partsOf('mods'));
diff('command rows in commands-guide.ts', cmds, [...new Set([...read('commands-guide.ts').matchAll(/label: "\/([a-z0-9-]+)/g)].map((x) => x[1]))].sort());
const addons = fs.readdirSync(path.join(root, 'skills', 'addons')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).filter((n) => !n.includes('.'));
const siteAddons = partsOf('add-ons');
diff('add-ons in the kit but not listed', addons.filter((a) => !siteAddons.includes(a)), []);

const m = fs.readFileSync(path.join(root, 'README.md'), 'utf8').match(/(\d+) opt-in slash commands/);
if (m && Number(m[1]) !== cmds.length) { bad++; console.log('DIFF README says ' + m[1] + ' commands, the kit has ' + cmds.length); }
console.log(bad ? bad + ' difference(s)' : 'site matches the kit');
process.exit(bad ? 1 : 0);
