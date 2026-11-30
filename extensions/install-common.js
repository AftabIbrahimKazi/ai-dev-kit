// Shared by every extension's install.js. Copies the extension into each editor's extensions folder found (VS Code, Insiders, Cursor,
// Windsurf, Antigravity, and their remote/server twins), verifies every file byte for byte, clears a stale ".obsolete" mark (an earlier
// uninstall leaves one and the editor then deletes the fresh copy), and registers the folder in extensions.json. Plain Node, no dependencies.
// AI_DEV_KIT_EDITOR_DIRS (path-delimited) replaces the editor search, for tests. Exit codes: 0 ok, 1 a copy failed verification, 3 no editor found.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EDITORS = ['.vscode', '.vscode-insiders', '.vscode-server', '.cursor', '.windsurf', '.antigravity', '.antigravity-server'];

function editorRoots() {
  if (process.env.AI_DEV_KIT_EDITOR_DIRS) return process.env.AI_DEV_KIT_EDITOR_DIRS.split(path.delimiter).filter(Boolean);
  return EDITORS.map((d) => path.join(os.homedir(), d, 'extensions')).filter((d) => fs.existsSync(path.dirname(d)));
}

function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }

function register(root, pkg, folder) {
  const obs = path.join(root, '.obsolete');
  const o = readJson(obs, null);
  if (o && typeof o === 'object' && folder in o) { delete o[folder]; fs.writeFileSync(obs, JSON.stringify(o)); }
  const reg = path.join(root, 'extensions.json');
  const list = readJson(reg, null);
  if (!Array.isArray(list)) return; // none yet: the editor builds it from the folders on start
  const id = `${pkg.publisher}.${pkg.name}`;
  const rest = list.filter((e) => !(e && e.identifier && String(e.identifier.id).toLowerCase() === id.toLowerCase()));
  rest.push({ identifier: { id }, version: pkg.version, location: { $mid: 1, path: '/' + path.join(root, folder).split(path.sep).join('/').replace(/^\//, ''), scheme: 'file' }, relativeLocation: folder, metadata: { installedTimestamp: Date.now(), source: 'vsix' } });
  fs.writeFileSync(reg, JSON.stringify(rest));
}

// dir: the extension's own folder; files: relative paths to copy. Returns the exit code.
function run(dir, files) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const prefix = `${pkg.publisher}.${pkg.name}-`;
  const remove = process.argv.includes('--remove');
  const roots = editorRoots();
  if (!roots.length) {
    console.error(`No editor extensions folder found (looked for ${EDITORS.join(', ')} in your home folder). Install it by hand: open an editor once, then run  node "${path.join(dir, 'install.js')}"  again; or copy the files ${files.join(', ')} from ${dir} into <home>/.vscode/extensions/${prefix}${pkg.version}/`);
    return 3;
  }
  let bad = 0;
  for (const root of roots) {
    const folder = prefix + pkg.version;
    const dest = path.join(root, folder);
    const old = fs.existsSync(root) ? fs.readdirSync(root).filter((d) => d.startsWith(prefix) && d !== folder) : [];
    for (const d of old) fs.rmSync(path.join(root, d), { recursive: true, force: true });
    if (remove) { fs.rmSync(dest, { recursive: true, force: true }); console.log(`removed from ${root}`); continue; }
    try {
      for (const f of files) { fs.mkdirSync(path.dirname(path.join(dest, f)), { recursive: true }); fs.copyFileSync(path.join(dir, f), path.join(dest, f)); }
      const wrong = files.filter((f) => !fs.existsSync(path.join(dest, f)) || !fs.readFileSync(path.join(dir, f)).equals(fs.readFileSync(path.join(dest, f))));
      if (wrong.length) { bad++; console.error(`VERIFY FAILED in ${dest}: ${wrong.join(', ')}`); continue; }
      try { register(root, pkg, folder); } catch (e) { console.error(`note: copied, but could not update the editor's extension list in ${root} (${e.message}); the editor still finds the folder on start`); }
      console.log(`installed and verified: ${dest}`);
    } catch (e) { bad++; console.error(`FAILED in ${root}: ${e.message}`); }
  }
  return bad ? 1 : 0;
}
module.exports = { run, editorRoots };
