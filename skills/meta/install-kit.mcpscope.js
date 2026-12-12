"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.catalogFile = exports.userConfigFile = void 0;
exports.kitServerNames = kitServerNames;
exports.plan = plan;
exports.readCatalog = readCatalog;
exports.provision = provision;
exports.register = register;
exports.migrate = migrate;
// Moves the kit's MCP servers from user scope (loaded into every session of every project, so they cost tokens everywhere) to the
// project (loaded only where chosen). The heavy files stay global in ~/.ai-dev-kit; only the registration moves.
//   node install-kit.cli.js mcp-scope --root <project> [--apply]      list and plan; --apply writes <project>/.mcp.json, saves the entries to the global list and removes them from user scope
//   node install-kit.cli.js mcp-scope --root <project> --servers a,b   register just those servers, from the global list, in this project (removes nothing)
// Never copies a secret: an env or header value that is not already a ${VAR} reference is replaced by ${NAME} and listed, so a
// project file that gets committed carries no key. Never touches a server the kit does not own.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const readJson = (f) => { try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
}
catch {
    return null;
} };
const userConfigFile = (home = os.homedir()) => path.join(home, '.claude.json');
exports.userConfigFile = userConfigFile;
// The servers the kit can register: one companion file per server under skills/mcp, plus the prefilter server of the system1 add-on.
function kitServerNames(library) {
    const names = new Set(['prefilter']);
    try {
        for (const f of fs.readdirSync(path.join(library, 'skills', 'mcp'))) {
            const m = /^mcp-manager\.([a-z0-9-]+)\.md$/.exec(f);
            if (m)
                names.add(m[1]);
        }
    }
    catch { /* no mcp folder in this library */ }
    return [...names].sort();
}
function plan(root, library, home) {
    const kit = kitServerNames(library);
    const user = Object.keys((readJson((0, exports.userConfigFile)(home)) || {}).mcpServers || {}).filter((n) => kit.includes(n));
    const proj = Object.keys((readJson(path.join(root, '.mcp.json')) || {}).mcpServers || {}).filter((n) => kit.includes(n));
    return { kitServers: kit, userLevel: user, inProject: proj, toMove: user, listed: Object.keys(readCatalog(home)).filter((n) => kit.includes(n) && !proj.includes(n)) };
}
const REF = /^\$\{[^}]+\}$/;
// copy an entry, swapping literal secret values for ${NAME} references; returns the names that now need an environment variable
function scrub(e) {
    const need = [];
    const out = JSON.parse(JSON.stringify(e));
    for (const key of ['env', 'headers']) {
        const m = out[key];
        if (!m)
            continue;
        for (const [k, v] of Object.entries(m)) {
            if (REF.test(String(v)))
                continue;
            const name = key === 'headers' ? k.toUpperCase().replace(/[^A-Z0-9]+/g, '_') : k;
            m[k] = `\${${name}}`;
            need.push(name);
        }
    }
    return { entry: out, need };
}
// The global side is a passive list: ~/.ai-dev-kit/mcp/servers.json holds each server's entry (secrets scrubbed) and registers nothing, so
// it costs no tokens anywhere. A project picks from it and the installer writes only those into that project's .mcp.json.
const catalogFile = (home = os.homedir()) => path.join(process.env.AI_DEV_KIT_HOME || home, '.ai-dev-kit', 'mcp', 'servers.json');
exports.catalogFile = catalogFile;
function readCatalog(home) { return (readJson((0, exports.catalogFile)(home)) || {}).servers || {}; }
function saveCatalog(entries, home) {
    const f = (0, exports.catalogFile)(home);
    const cur = readCatalog(home);
    for (const [k, v] of Object.entries(entries))
        if (!cur[k])
            cur[k] = v; // never overwrite a server already listed
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ servers: cur }, null, 2) + '\n');
}
// The prefilter server runs from ~/.ai-dev-kit/mcp, but the kit ships its files inside the add-on. Copy any that are missing, so the entry
// never points at a script that is not there. Never overwrites a file already present.
const SERVER_FILES = {
    prefilter: [['prefilter-mcp', 'prefilter'], ['ladder', 'ladder'], ['laya-ctl', 'laya-ctl']],
};
function provision(name, library, home) {
    const dir = path.dirname((0, exports.catalogFile)(home));
    const done = [];
    for (const [from, to] of SERVER_FILES[name] || []) {
        const dest = path.join(dir, `${to}.js`);
        const src = path.join(library, 'skills', 'addons', `system1-${name}.${from}.js`);
        if (fs.existsSync(dest) || !fs.existsSync(src))
            continue;
        fs.mkdirSync(dir, { recursive: true });
        fs.copyFileSync(src, dest);
        done.push(`${to}.js`);
    }
    return done;
}
// a script the entry runs from the global mcp folder that is still missing, or null
function missingScript(e, home) {
    const dir = path.resolve(path.dirname((0, exports.catalogFile)(home)));
    for (const a of e.args || []) {
        if (!/\.(c|m)?js$/.test(a))
            continue;
        const abs = path.resolve(a);
        if (path.dirname(abs) === dir && !fs.existsSync(abs))
            return abs;
    }
    return null;
}
// Register chosen servers from the list (or, failing that, from user scope) in the project. Removes nothing.
function register(root, library, names, home) {
    const p = plan(root, library, home);
    const res = { ...p, applied: false, wrote: null, removed: [], failed: [], needEnv: [], notes: [] };
    const cat = readCatalog(home);
    const user = (readJson((0, exports.userConfigFile)(home)) || {}).mcpServers || {};
    const file = path.join(root, '.mcp.json');
    const cur = readJson(file) || {};
    cur.mcpServers = cur.mcpServers || {};
    for (const name of names) {
        if (cur.mcpServers[name]) {
            res.notes.push(`${name}: already in the project, kept as it is`);
            continue;
        }
        const src = cat[name] || (user[name] ? scrub(user[name]).entry : null);
        if (!src) {
            res.failed.push(name);
            res.notes.push(`${name}: not in the list (${(0, exports.catalogFile)(home)}); set it up with mcp-manager first`);
            continue;
        }
        const copied = provision(name, library, home);
        if (copied.length)
            res.notes.push(`${name}: installed ${copied.join(', ')} in ${path.dirname((0, exports.catalogFile)(home))}`);
        const gone = missingScript(src, home);
        if (gone) {
            res.failed.push(name);
            res.notes.push(`${name}: not registered, its script is missing (${gone}) and the kit has no copy to install`);
            continue;
        }
        const s = scrub(src);
        cur.mcpServers[name] = s.entry;
        res.needEnv.push(...s.need);
    }
    if (Object.keys(cur.mcpServers).length) {
        fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
        res.wrote = file;
        res.applied = true;
    }
    res.needEnv = [...new Set(res.needEnv)];
    if (res.needEnv.length)
        res.notes.push(`set these environment variables (names only): ${res.needEnv.join(', ')}`);
    return res;
}
function migrate(root, library, o) {
    const p = plan(root, library, o.home);
    const res = { ...p, applied: false, wrote: null, removed: [], failed: [], needEnv: [], notes: [] };
    if (!p.toMove.length) {
        res.notes.push('no kit MCP server is registered at user level; nothing to move');
        return res;
    }
    if (!o.apply) {
        res.notes.push('dry run: nothing written or removed; add --apply');
        return res;
    }
    const user = (readJson((0, exports.userConfigFile)(o.home)) || {}).mcpServers || {};
    const file = path.join(root, '.mcp.json');
    const cur = readJson(file) || {};
    cur.mcpServers = cur.mcpServers || {};
    const skipped = new Set();
    for (const name of p.toMove) {
        if (cur.mcpServers[name]) {
            res.notes.push(`${name}: already in the project, kept as it is`);
            continue;
        }
        const copied = provision(name, library, o.home);
        if (copied.length)
            res.notes.push(`${name}: installed ${copied.join(', ')} in ${path.dirname((0, exports.catalogFile)(o.home))}`);
        const gone = missingScript(user[name], o.home);
        if (gone) {
            skipped.add(name);
            res.notes.push(`${name}: not moved, its script is missing (${gone}) and the kit has no copy to install`);
            continue;
        }
        const s = scrub(user[name]);
        cur.mcpServers[name] = s.entry;
        res.needEnv.push(...s.need);
    }
    fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
    res.wrote = file;
    res.applied = true;
    const listed = {};
    const moved = p.toMove.filter((n) => !skipped.has(n));
    for (const name of moved)
        listed[name] = scrub(user[name]).entry;
    saveCatalog(listed, o.home); // the list keeps every moved server, so removing it from user scope loses nothing
    for (const name of moved)
        (o.remove(name) ? res.removed : res.failed).push(name);
    res.needEnv = [...new Set(res.needEnv)];
    if (res.needEnv.length)
        res.notes.push(`set these environment variables (names only, values were not copied): ${res.needEnv.join(', ')}`);
    if (res.failed.length)
        res.notes.push(`could not remove from user scope: ${res.failed.join(', ')}; run: claude mcp remove <name> --scope user`);
    res.notes.push(`saved to the list ${(0, exports.catalogFile)(o.home)}; other projects that used them pick what they need with: mcp-scope --servers <names>`);
    return res;
}
