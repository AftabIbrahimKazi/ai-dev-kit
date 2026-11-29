const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs, collect, place } = require('../skills/addons/figma-code.run.js');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fcr-'));
const put = (d, f, c = 'x') => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); };

t('variants: none means code|kit; code, kit and code|kit are read wherever they sit', () => {
  assert.deepStrictEqual(parseArgs(['a.svg']).variant, { code: true, kit: true });
  assert.deepStrictEqual(parseArgs(['code', 'a.svg']).variant, { code: true, kit: false });
  assert.deepStrictEqual(parseArgs(['a.svg', 'kit']).variant, { code: false, kit: true });
  assert.deepStrictEqual(parseArgs(['a.svg', 'code|kit']).variant, { code: true, kit: true });
  assert.deepStrictEqual(parseArgs(['kit|code', 'a.svg']).paths, ['a.svg']);
});
t('flags: fonts, root and name take a value; the rest are switches', () => {
  const a = parseArgs(['a.svg', '--download-fonts', '--fonts', 'F', '--force', '--root', 'R']);
  assert.strictEqual(a.flags.fonts, 'F'); assert.strictEqual(a.flags.root, 'R'); assert.strictEqual(a.flags['download-fonts'], true); assert.deepStrictEqual(a.paths, ['a.svg']);
});
t('verify is a subcommand with two paths', () => {
  const a = parseArgs(['verify', 'd.svg', 'p.html']);
  assert.ok(a.verify); assert.deepStrictEqual(a.paths, ['d.svg', 'p.html']);
});
t('collect: a file, a folder and several files; other files are listed, not converted', () => {
  const d = tmp();
  put(d, 'in/a.svg'); put(d, 'in/b.svg'); put(d, 'in/sub/c.svg'); put(d, 'in/pic.png');
  assert.strictEqual(collect(['in'], d).svgs.length, 3);
  assert.strictEqual(collect(['in/a.svg'], d).svgs.length, 1);
  const two = collect(['in/a.svg', 'in/pic.png', 'in/b.svg'], d);
  assert.strictEqual(two.svgs.length, 2); assert.strictEqual(two.others.length, 1);
  assert.throws(() => collect(['nope'], d), /not found/);
});
t('collect: with no path it looks in project-context/screens/figma, then project-context/design', () => {
  const d = tmp();
  put(d, 'project-context/design/x.svg');
  assert.match(collect([], d).from, /project-context\/design$/);
  put(d, 'project-context/screens/figma/y.svg');
  const r = collect([], d);
  assert.match(r.from, /screens\/figma$/); assert.strictEqual(r.svgs.length, 1);
  assert.strictEqual(collect([], tmp()).svgs.length, 0);
});
t('place: a plain project gets the page, css and assets in public/ with working relative links', () => {
  const d = tmp(); const out = path.join(d, 'figma-code-out', 'home');
  put(d, 'public/keep.txt');
  put(out, 'index.html', '<link rel="stylesheet" href="styles.css"><img src="assets/p.png">');
  put(out, 'styles.css', '@font-face{src:url(assets/f.ttf)}.a{background:url(assets/p.png)}');
  put(out, 'assets/p.png', 'png'); put(out, 'assets/f.ttf', 'ttf');
  const r = place(out, d, 'home', false, false);
  assert.ok(r.files.includes('public/home.html') && r.files.includes('public/css/home.css'));
  const html = fs.readFileSync(path.join(d, 'public/home.html'), 'utf8');
  const css = fs.readFileSync(path.join(d, 'public/css/home.css'), 'utf8');
  assert.ok(html.includes('href="css/home.css"') && html.includes('src="assets/figma/home/p.png"'));
  assert.ok(css.includes('url(../assets/figma/home/f.ttf)') && css.includes('url(../assets/figma/home/p.png)'));
  assert.ok(fs.existsSync(path.join(d, 'public/assets/figma/home/p.png')));
});
t('place: never overwrites without force; follows an existing styles/ folder; dry run writes nothing', () => {
  const d = tmp(); const out = path.join(d, 'figma-code-out', 'a');
  put(out, 'index.html', '<link href="styles.css">'); put(out, 'styles.css', 'a{}');
  put(d, 'styles/keep.css');
  const dry = place(out, d, 'a', false, true);
  assert.ok(dry.files.includes('styles/a.css')); assert.ok(!fs.existsSync(path.join(d, 'a.html')));
  place(out, d, 'a', false, false);
  assert.throws(() => place(out, d, 'a', false, false), /already exists/);
  place(out, d, 'a', true, false);
});
