// Editor extension installers: every listed editor folder gets a verified copy, an old version is replaced, a re-run is safe, --remove cleans up.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const { installEditorExtensions } = require('../skills/meta/install-kit.cli.js');
let failed = 0;
const check = (n, ok) => { if (ok) console.log('ok   ' + n); else { failed++; console.log('FAIL ' + n); } };
const lib = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-inst-'));
const a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
process.env.AI_DEV_KIT_EDITOR_DIRS = [a, b].join(path.delimiter);
fs.mkdirSync(path.join(a, 'ai-dev-kit.kit-status-0.0.1'), { recursive: true });
const r = installEditorExtensions(lib, ['kit-status', 'narrate-buttons', 'nope']);
check('both extensions install and verify', r[0].ok && r[1].ok);
check('an unknown extension fails with a reason', !r[2].ok && /not found/.test(r[2].note));
check('copied into every editor folder', fs.existsSync(path.join(b, 'ai-dev-kit.narrate-buttons-0.2.0', 'media', 'icon.svg')) && fs.existsSync(path.join(a, 'ai-dev-kit.kit-status-0.1.0', 'lib.js')));
check('older version removed', !fs.existsSync(path.join(a, 'ai-dev-kit.kit-status-0.0.1')));
check('re-run is safe', installEditorExtensions(lib, ['kit-status'])[0].ok);
cp.spawnSync(process.execPath, [path.join(lib, 'extensions', 'kit-status', 'install.js'), '--remove']);
check('--remove cleans every folder', !fs.existsSync(path.join(a, 'ai-dev-kit.kit-status-0.1.0')) && !fs.existsSync(path.join(b, 'ai-dev-kit.kit-status-0.1.0')));
// stale .obsolete mark and an extensions.json registry
const c = path.join(tmp, 'c'); fs.mkdirSync(c);
fs.writeFileSync(path.join(c, '.obsolete'), JSON.stringify({ 'ai-dev-kit.kit-status-0.1.0': true, 'other.x-1': true }));
fs.writeFileSync(path.join(c, 'extensions.json'), JSON.stringify([{ identifier: { id: 'other.x' }, version: '1' }]));
process.env.AI_DEV_KIT_EDITOR_DIRS = c;
check('install works over a stale obsolete mark', installEditorExtensions(lib, ['kit-status'])[0].ok);
check('obsolete mark cleared, others kept', fs.readFileSync(path.join(c, '.obsolete'), 'utf8') === '{"other.x-1":true}');
const reg = JSON.parse(fs.readFileSync(path.join(c, 'extensions.json'), 'utf8'));
check('registered once, others kept', reg.length === 2 && reg.filter((e) => e.identifier.id === 'ai-dev-kit.kit-status').length === 1);
// no editor at all: a clear message with the manual way
const home = path.join(tmp, 'emptyhome'); fs.mkdirSync(home);
const env = { ...process.env, HOME: home, USERPROFILE: home }; delete env.AI_DEV_KIT_EDITOR_DIRS;
const none = cp.spawnSync(process.execPath, [path.join(lib, 'extensions', 'kit-status', 'install.js')], { encoding: 'utf8', env });
check('no editor found: exit 3 with the by-hand instructions', none.status === 3 && /by hand/.test(none.stderr));
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
