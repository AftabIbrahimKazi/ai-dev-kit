#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseKinds = parseKinds;
exports.standardsMode = standardsMode;
exports.stamp = stamp;
exports.run = run;
exports.main = main;
// Asset version stamping: sets ?v=<value> on local <link href> and <script src> URLs so browsers fetch the new file after a release.
// Plain Node, no dependencies.
//
//   node assets.js <link|script|link,script|all> [name] [--root D] [--mode auto|package|hash] [--dry-run] [--json]
//
// kinds: link = <link href>, script = <script src>; "link|script", "link,script" and "all" mean both.
// name:  only URLs whose path contains this text (case-insensitive), e.g. "main.css" or "vendor".
// mode:  the project decides by default (auto), in this order:
//          1. the project's standards: a line "asset-version: package" or "asset-version: hash" in
//             coding-standards/versioning-standards.md (never CLAUDE.md: it stays minimal)
//          2. the project's existing tags: ?v= values that look like a content hash -> hash of the file;
//             values that look like a version -> nearest package.json version
//          3. nothing to go on -> nearest package.json version, else hash of the file
//        --mode package or --mode hash overrides all of it. Remote, data: and templated URLs ({{ }}, <?, ${ }) are never touched.
// Scans .html .htm .php .astro .vue .svelte .njk .liquid .twig .ejs .hbs, skipping node_modules, dotdirs, dist and build.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
// Where the project's standards are: inside the coding-standards skill (<skill-root>/coding-standards/), or the older project-level folder.
function stdDir(cwd) {
    for (const r of ['.claude/skills', '.opencode/skills', '.agents/skills']) {
        const d = r + '/coding-standards';
        if (fs.existsSync(path.join(cwd, d, 'index.md')) || fs.existsSync(path.join(cwd, d, 'company', 'INDEX.md')))
            return d;
    }
    return 'coding-standards';
}
const EXT = new Set(['.html', '.htm', '.php', '.astro', '.vue', '.svelte', '.njk', '.liquid', '.twig', '.ejs', '.hbs']);
const SKIP_DIR = new Set(['node_modules', 'dist', 'build']);
const TAG_RE = /<(link|script)\b[^>]*>/gi;
const HASHY = /^(?=.*[a-f])[0-9a-f]{6,}$/i;
const VERSIONY = /^\d+\.\d+\.\d+([-.][0-9a-z.]+)?$/i;
function parseKinds(word) {
    if (!word)
        return null;
    const w = word.toLowerCase();
    if (w === 'all' || w === 'assets')
        return ['link', 'script'];
    const parts = w.split(/[|,+]/).map((p) => p.replace(/s$/, ''));
    if (!parts.length || !parts.every((p) => p === 'link' || p === 'script'))
        return null;
    return [...new Set(parts)];
}
function walk(dir, out) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name.startsWith('.') || SKIP_DIR.has(e.name))
            continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory())
            walk(full, out);
        else if (EXT.has(path.extname(e.name).toLowerCase()))
            out.push(full);
    }
}
// The project's own rule, if its standards state one.
function standardsMode(root) {
    for (const f of [stdDir(root) + '/versioning-standards.md']) {
        try {
            const m = /asset[- ]version\s*[:=]\s*`?(package|hash)\b/i.exec(fs.readFileSync(path.join(root, f), 'utf8'));
            if (m)
                return m[1].toLowerCase();
        }
        catch { /* file absent: try the next */ }
    }
    return null;
}
function nearestVersion(file, root) {
    let dir = path.dirname(file);
    for (;;) {
        const pj = path.join(dir, 'package.json');
        if (fs.existsSync(pj)) {
            try {
                const v = JSON.parse(fs.readFileSync(pj, 'utf8')).version;
                if (typeof v === 'string' && v)
                    return v;
            }
            catch { /* unreadable package.json: keep walking up */ }
        }
        if (path.resolve(dir) === path.resolve(root) || path.dirname(dir) === dir)
            return null;
        dir = path.dirname(dir);
    }
}
const isLocal = (u) => !!u && !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u) && !/\{\{|<\?|\$\{|<%/.test(u);
// split "a/b.css?x=1&v=2#h" into path, query pairs and hash
function splitUrl(u) {
    const h = u.indexOf('#');
    const hash = h >= 0 ? u.slice(h) : '';
    const rest = h >= 0 ? u.slice(0, h) : u;
    const q = rest.indexOf('?');
    return { p: q >= 0 ? rest.slice(0, q) : rest, pairs: q >= 0 ? rest.slice(q + 1).split('&').filter(Boolean) : [], hash };
}
const isV = (x) => x.startsWith('v=');
function stamp(u, value) {
    const { p, pairs, hash } = splitUrl(u);
    const next = pairs.some(isV) ? pairs.map((x) => (isV(x) ? `v=${value}` : x)) : [...pairs, `v=${value}`];
    return `${p}?${next.join('&')}${hash}`;
}
function fileHash(file) {
    try {
        return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
    }
    catch {
        return null;
    }
}
function resolveFile(from, root, url) {
    const p = splitUrl(url).p;
    return p.startsWith('/') ? path.join(root, p) : path.resolve(path.dirname(from), p);
}
const attrOf = (k) => (k === 'link' ? 'href' : 'src');
function run(root, kinds, name, mode, write) {
    const files = [];
    walk(root, files);
    const want = (url, k) => kinds.includes(k) && isLocal(url) && (!name || splitUrl(url).p.toLowerCase().includes(name.toLowerCase()));
    let resolved = 'package';
    let source = 'default: package.json version';
    if (mode !== 'auto') {
        resolved = mode;
        source = `--mode ${mode}`;
    }
    else {
        const std = standardsMode(root);
        if (std) {
            resolved = std;
            source = `project standards (asset-version: ${std})`;
        }
        else {
            let hashy = 0;
            let versiony = 0;
            for (const f of files) {
                for (const m of fs.readFileSync(f, 'utf8').matchAll(TAG_RE)) {
                    const k = m[1].toLowerCase();
                    const a = new RegExp(`\\b${attrOf(k)}\\s*=\\s*(["'])(.*?)\\1`, 'i').exec(m[0]);
                    const v = a ? splitUrl(a[2]).pairs.find(isV)?.slice(2) : undefined;
                    if (v && HASHY.test(v))
                        hashy++;
                    else if (v && VERSIONY.test(v))
                        versiony++;
                }
            }
            if (hashy > versiony) {
                resolved = 'hash';
                source = `existing tags use content hashes (${hashy})`;
            }
            else if (versiony > 0)
                source = `existing tags use versions (${versiony})`;
        }
    }
    const res = { mode: resolved, source, changes: [], skipped: [], files: 0 };
    for (const f of files) {
        const text = fs.readFileSync(f, 'utf8');
        let touched = false;
        const out = text.replace(TAG_RE, (tag, kind) => {
            const k = kind.toLowerCase();
            const re = new RegExp(`(\\b${attrOf(k)}\\s*=\\s*)(["'])(.*?)\\2`, 'i');
            const a = re.exec(tag);
            if (!a || !want(a[3], k))
                return tag;
            const url = a[3];
            const value = resolved === 'package' ? nearestVersion(f, root) || fileHash(resolveFile(f, root, url)) : fileHash(resolveFile(f, root, url));
            if (!value) {
                res.skipped.push({ file: path.relative(root, f), url, why: resolved === 'hash' ? 'referenced file not found' : 'no package.json version and file not found' });
                return tag;
            }
            const to = stamp(url, value);
            if (to === url)
                return tag;
            res.changes.push({ file: path.relative(root, f), tag: k, from: url, to });
            touched = true;
            return tag.replace(re, (_m, p1, q) => `${p1}${q}${to}${q}`);
        });
        if (touched) {
            res.files++;
            if (write)
                fs.writeFileSync(f, out);
        }
    }
    return res;
}
function main(argv) {
    const kinds = parseKinds(argv[0]);
    if (!kinds) {
        console.error('usage: node assets.js <link|script|link,script|all> [name] [--root D] [--mode auto|package|hash] [--dry-run] [--json]');
        return 2;
    }
    let root = process.cwd();
    let mode = 'auto';
    let name;
    let dry = false;
    let json = false;
    for (let i = 1; i < argv.length; i++) {
        const k = argv[i];
        if (k === '--root')
            root = path.resolve(argv[++i] || '.');
        else if (k === '--mode')
            mode = argv[++i];
        else if (k === '--dry-run')
            dry = true;
        else if (k === '--json')
            json = true;
        else if (!k.startsWith('--'))
            name = k;
    }
    if (!['auto', 'package', 'hash'].includes(mode)) {
        console.error('--mode must be auto, package or hash');
        return 2;
    }
    const r = run(root, kinds, name, mode, !dry);
    if (json) {
        console.log(JSON.stringify({ dryRun: dry, ...r }, null, 2));
        return 0;
    }
    console.log(`${dry ? 'DRY-RUN ' : ''}assets: ${kinds.join('+')}${name ? ` matching "${name}"` : ''}; version from ${r.mode} [${r.source}]`);
    for (const c of r.changes)
        console.log(`  ${c.file}  ${c.from} -> ${c.to}`);
    for (const s of r.skipped)
        console.log(`  skipped ${s.file}  ${s.url}: ${s.why}`);
    console.log(`${r.changes.length} URL(s) in ${r.files} file(s)${dry ? ' would change' : ' updated'}${r.skipped.length ? `, ${r.skipped.length} skipped` : ''}`);
    return 0;
}
if (require.main === module)
    process.exitCode = main(process.argv.slice(2));
