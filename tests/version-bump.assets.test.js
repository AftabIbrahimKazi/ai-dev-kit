const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseKinds, stamp, run, standardsMode } = require('../skills/workflow/version-bump.assets.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const proj = (html, extra = {}) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vba-'));
  fs.writeFileSync(path.join(d, 'package.json'), '{"version":"2.0.0"}');
  fs.mkdirSync(path.join(d, 'css')); fs.writeFileSync(path.join(d, 'css/a.css'), 'a{}');
  fs.mkdirSync(path.join(d, 'js')); fs.writeFileSync(path.join(d, 'js/b.js'), 'b()');
  fs.writeFileSync(path.join(d, 'index.html'), html);
  for (const [f, c] of Object.entries(extra)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); }
  return d;
};

t('kind words: link, script, pipes, commas, plurals, all', () => {
  assert.deepStrictEqual(parseKinds('link'), ['link']);
  assert.deepStrictEqual(parseKinds('scripts'), ['script']);
  assert.deepStrictEqual(parseKinds('link|script'), ['link', 'script']);
  assert.deepStrictEqual(parseKinds('script,link'), ['script', 'link']);
  assert.deepStrictEqual(parseKinds('all'), ['link', 'script']);
  assert.strictEqual(parseKinds('major'), null);
});
t('stamp adds, replaces and keeps other params and the hash', () => {
  assert.strictEqual(stamp('a.css', '1'), 'a.css?v=1');
  assert.strictEqual(stamp('a.css?x=1', '1'), 'a.css?x=1&v=1');
  assert.strictEqual(stamp('a.css?v=0&x=1#h', '2'), 'a.css?v=2&x=1#h');
});
t('default uses the package.json version; remote and templated urls are left alone', () => {
  const d = proj('<link href="css/a.css">\n<link href="https://x/y.css">\n<script src="{{ asset }}"></script>\n<script src="js/b.js"></script>');
  const r = run(d, ['link', 'script'], undefined, 'auto', true);
  assert.strictEqual(r.mode, 'package');
  assert.strictEqual(r.changes.length, 2);
  const out = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
  assert.ok(out.includes('css/a.css?v=2.0.0') && out.includes('js/b.js?v=2.0.0') && out.includes('https://x/y.css"') && out.includes('{{ asset }}"'));
});
t('kind and name filters narrow what changes', () => {
  const d = proj('<link href="css/a.css"><script src="js/b.js"></script>');
  assert.strictEqual(run(d, ['link'], undefined, 'auto', false).changes.length, 1);
  assert.strictEqual(run(d, ['link', 'script'], 'b.js', 'auto', false).changes.length, 1);
  assert.strictEqual(fs.readFileSync(path.join(d, 'index.html'), 'utf8').includes('?v='), false, 'dry run writes nothing');
});
t('the project standards pick hash over the default', () => {
  const d = proj('<link href="css/a.css">', { 'coding-standards/versioning-standards.md': 'asset-version: hash\n' });
  assert.strictEqual(standardsMode(d), 'hash');
  const r = run(d, ['link'], undefined, 'auto', false);
  assert.strictEqual(r.mode, 'hash');
  assert.match(r.changes[0].to, /^css\/a\.css\?v=[0-9a-f]{8}$/);
});
t('existing hash-looking values make the project hash-based when standards are silent', () => {
  const d = proj('<link href="css/a.css?v=deadbeef"><script src="js/b.js?v=cafe1234"></script>');
  assert.strictEqual(run(d, ['link', 'script'], undefined, 'auto', false).mode, 'hash');
});
t('--mode overrides the project; a missing file is skipped in hash mode', () => {
  const d = proj('<link href="css/missing.css">');
  const r = run(d, ['link'], undefined, 'hash', false);
  assert.strictEqual(r.changes.length, 0);
  assert.strictEqual(r.skipped.length, 1);
});
