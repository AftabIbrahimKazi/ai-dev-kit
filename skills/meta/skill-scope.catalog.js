"use strict";
// The kit's feature catalog: every skill, slash command and mod with one line in everyday words, so a request can be matched
// to a feature the user does not know by name. The list is read from the files themselves; only the wording lives in
// catalog.json, and tests/skill-scope.catalog.test.js fails when a feature has none. Read-only, no network.
//
//   node skill-scope.catalog.js [--json] [--missing]
//
// --missing prints features with no everyday line and exits 1 if there are any. Exit codes: 0 done, 1 missing lines.
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.catalog = catalog;
exports.loadPlain = loadPlain;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const read = (p) => { try {
    return fs.readFileSync(p, 'utf8');
}
catch {
    return '';
} };
const entries = (p) => { try {
    return fs.readdirSync(p, { withFileTypes: true });
}
catch {
    return [];
} };
const field = (text, key) => {
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
    return (new RegExp('^' + key + ':\\s*(.+)$', 'm').exec(head)?.[1] ?? '').trim().replace(/^(["'])([\s\S]*)\1$/, '$2');
};
const walk = (dir) => entries(dir).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
// Library layout: <root>/skills/<group>/*.md, skills/commands/, mods/. Installed: <root>/.claude/skills/<name>/SKILL.md, .claude/commands/.
function catalog(root, plain) {
    const found = new Map();
    const add = (name, kind, about) => {
        const f = found.get(name) ?? { name, kinds: [], plain: plain[name] ?? '', about };
        if (!f.kinds.includes(kind))
            f.kinds.push(kind);
        found.set(name, f);
    };
    const claude = path.join(root, '.claude');
    const installed = !fs.existsSync(path.join(root, 'skills', 'meta'));
    const skillDirs = installed ? ['skills', 'archived-skills'].map((d) => path.join(claude, d)) : [path.join(root, 'skills')];
    const commandDir = installed ? path.join(claude, 'commands') : path.join(root, 'skills', 'commands');
    for (const file of skillDirs.flatMap(walk)) {
        if (!file.endsWith('.md') || file.startsWith(commandDir + path.sep) || (installed && path.basename(file) !== 'SKILL.md'))
            continue;
        const text = read(file);
        if (field(text, 'name'))
            add(field(text, 'name'), 'skill', field(text, 'description'));
    }
    for (const e of entries(commandDir))
        if (e.name.endsWith('.md'))
            add(e.name.slice(0, -3), 'command', field(read(path.join(commandDir, e.name)), 'description'));
    try {
        const market = JSON.parse(read(path.join(root, 'mods', '.claude-plugin', 'marketplace.json')));
        for (const p of market.plugins)
            add(p.name, 'mod', p.description);
    }
    catch { /* an installed project has no marketplace file */ }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
function loadPlain(here = __dirname) {
    for (const n of ['catalog.json', 'skill-scope.catalog.json']) {
        const text = read(path.join(here, n));
        if (text)
            return JSON.parse(text);
    }
    return {};
}
function main() {
    // library: skills/meta/ -> repo root; installed: .claude/skills/skill-scope/ -> project root
    const up = path.basename(__dirname) === 'skill-scope' ? ['..', '..', '..'] : ['..', '..'];
    const all = catalog(path.join(__dirname, ...up), loadPlain());
    const args = process.argv.slice(2);
    if (args.includes('--missing')) {
        const missing = all.filter((f) => !f.plain).map((f) => f.name);
        if (missing.length) {
            console.log(missing.join('\n'));
            process.exitCode = 1;
        }
        return;
    }
    console.log(args.includes('--json') ? JSON.stringify(all) : all.map((f) => `${f.name} (${f.kinds.join(', ')}): ${f.plain || f.about}`).join('\n'));
}
if (require.main === module)
    main();
