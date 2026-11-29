#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEMPLATES = void 0;
exports.init = init;
exports.survey = survey;
exports.main = main;
// /ctx entry point. Two things, plus the old scanner for everything else:
//   node layout.js                  show where the project stands and the two options
//   node layout.js init             create the project folder layout where it is missing (never overwrites a file)
//   node layout.js analyze [folder] survey the project for the model (what it is, what is where) and list the files that changed
//   node layout.js <status|detect|changed|stamp|root|add ...>   passed to scan.js unchanged
// The layout (every index.md starts as a short template the model fills in once, during analyze):
//   project-context/  index.md, bug-sheet/, docs/{index.md, idea-docs/, plan-docs/}, screens/{assets/{3d,audio,icons,images,videos}, figma/}
//   findings/         index.md, kit/ (kit bug reports), project/ (project bug reports), each with its index.md and a report template
// CLAUDE.md and handover.md belong to the installer and the handover skill; this script only reports whether they exist.
// project-context/ is private: it is added to .gitignore. Plain Node, no dependencies, no network.
const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");
const DIRS = [
    'project-context/bug-sheet', 'project-context/docs/idea-docs', 'project-context/docs/plan-docs',
    'project-context/screens/assets/3d', 'project-context/screens/assets/audio', 'project-context/screens/assets/icons',
    'project-context/screens/assets/images', 'project-context/screens/assets/videos', 'project-context/screens/figma',
    'findings/kit', 'findings/project',
];
const FOLDERS_BLOCK = '<!-- folders:start -->\n| Folder | Files | Analyzed | Purpose |\n|---|---|---|---|\n<!-- folders:end -->';
const TABLE = '| File | What it is | Open when |\n|---|---|---|\n';
const idx = (title, purpose, body) => `# ${title}\n\nPurpose: ${purpose}\nStatus: not analyzed. Drop files here, then run /ctx analyze.\n\n${body}`;
const report = (kind) => `# ${kind === 'kit' ? 'Kit' : 'Project'} bug report: <title>

When: <time>, <week-day> <dd-mm-yyyy>
Where: <file:line, command or page>
Status: open

## What happened
<the actual result, with the exact error text>

## What was expected
<one sentence>

## Steps to reproduce
1.

## Evidence
<log lines, screenshot path, failing test>

## Notes
<what was already tried>
`;
exports.TEMPLATES = {
    'project-context/index.md': `# Project context\n\nPrivate project docs, never committed. Read this file first, then open one folder's index.md for the task at hand. Open a raw file only when that index says to.\n\n${FOLDERS_BLOCK}\n\n## What this project is\nNot analyzed yet. Run /ctx analyze.\n\n## Map\nNot analyzed yet.\n`,
    'project-context/docs/index.md': idx('docs', 'ideas and plans written down before and during the build', 'Sub-folders: idea-docs (raw ideas and notes), plan-docs (plans to build from).\n\n' + TABLE),
    'project-context/docs/idea-docs/index.md': idx('idea-docs', 'raw ideas, notes and references that are not decided yet', TABLE),
    'project-context/docs/plan-docs/index.md': idx('plan-docs', 'plans and specs to build from, newest decisions first', TABLE),
    'findings/index.md': `# Findings\n\nBug reports found while working. Two kinds, one folder each:\n- kit/: the kit itself misbehaved (a skill, command, hook or script)\n- project/: this project's own code misbehaved\n\nFile name: <kind>-bug-report-<title>-<time>-<week-day>-<dd-mm-yyyy>.md (copy the template in each folder). One report per bug; set Status to fixed when it is, and keep the file.\n`,
    'findings/kit/index.md': idx('kit findings', 'bugs in the kit, one report each', TABLE),
    'findings/project/index.md': idx('project findings', 'bugs in this project, one report each', TABLE),
    'findings/kit/kit-bug-report-title-time-week-day-dd-mm-yyyy.md': report('kit'),
    'findings/project/project-bug-report-title-time-week-day-dd-mm-yyyy.md': report('project'),
};
const has = (cwd, rel) => fs.existsSync(path.join(cwd, rel));
function init(cwd) {
    const created = [];
    const kept = [];
    for (const d of DIRS) {
        if (has(cwd, d))
            kept.push(d + '/');
        else {
            fs.mkdirSync(path.join(cwd, d), { recursive: true });
            created.push(d + '/');
        }
    }
    for (const [rel, text] of Object.entries(exports.TEMPLATES)) {
        if (has(cwd, rel) || (rel.endsWith('/index.md') && has(cwd, rel.replace(/index\.md$/, 'INDEX.md')))) {
            kept.push(rel);
            continue;
        }
        fs.mkdirSync(path.dirname(path.join(cwd, rel)), { recursive: true });
        fs.writeFileSync(path.join(cwd, rel), text);
        created.push(rel);
    }
    const f = path.join(cwd, '.gitignore');
    let cur = '';
    try {
        cur = fs.readFileSync(f, 'utf8');
    }
    catch { /* none yet */ }
    const ignored = cur.split(/\r?\n/).some((l) => ['project-context', 'project-context/', '/project-context', '/project-context/'].includes(l.trim()));
    if (!ignored)
        fs.writeFileSync(f, cur + (cur && !cur.endsWith('\n') ? '\n' : '') + '# private project docs\nproject-context/\n');
    return { created, kept, gitignoreUpdated: !ignored, missing: ['CLAUDE.md', 'handover.md'].filter((m) => !has(cwd, m)) };
}
const layoutState = (cwd) => {
    const need = [...DIRS.map((d) => d + '/'), ...Object.keys(exports.TEMPLATES)];
    const missing = need.filter((n) => !has(cwd, n.replace(/\/$/, '')) && !(n.endsWith('/index.md') && has(cwd, n.replace(/index\.md$/, 'INDEX.md'))));
    return { complete: missing.length === 0, missing };
};
function sibling(installed, library) { return path.join(__dirname, fs.existsSync(path.join(__dirname, installed)) ? installed : library); }
const scan = (args, cwd) => {
    const r = cp.spawnSync(process.execPath, [sibling('scan.js', 'project-context.scan.js'), ...args, '--cwd', cwd], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    return { out: ((r.stdout || '') + (r.stderr || '')).trim(), code: r.status ?? 1 };
};
// facts about the project, gathered by code so the model reads a screen of text instead of the repository
function survey(cwd) {
    const L = [];
    let pkg = null;
    try {
        pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
    }
    catch { /* none */ }
    const type = (() => { try {
        return require(sibling('scan.js', 'project-context.scan.js')).guessType(cwd);
    }
    catch {
        return 'unknown';
    } })();
    L.push(`project: ${pkg && pkg.name ? pkg.name : path.basename(cwd)}${pkg && pkg.description ? ' - ' + pkg.description : ''}`);
    L.push(`type: ${type}`);
    if (pkg) {
        const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
        L.push(`stack: ${deps.slice(0, 18).join(', ') || 'no dependencies'}${deps.length > 18 ? ` (+${deps.length - 18} more)` : ''}`);
        if (pkg.scripts)
            L.push(`scripts: ${Object.keys(pkg.scripts).slice(0, 12).join(', ')}`);
    }
    for (const m of ['composer.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pubspec.yaml'])
        if (has(cwd, m))
            L.push(`also: ${m}`);
    for (const r of ['README.md', 'readme.md']) {
        if (!has(cwd, r))
            continue;
        const lines = fs.readFileSync(path.join(cwd, r), 'utf8').split(/\r?\n/);
        const title = lines.find((l) => /^#\s/.test(l)) || '';
        const para = lines.slice(lines.indexOf(title) + 1).filter((l) => l.trim() && !/^[#|>`!\[-]/.test(l.trim()))[0] || '';
        L.push(`readme: ${title.replace(/^#\s*/, '')}${para ? ' - ' + para.slice(0, 300) : ''}`);
        break;
    }
    const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.astro', 'vendor', '.claude', '.opencode']);
    const entries = fs.readdirSync(cwd, { withFileTypes: true }).filter((e) => !SKIP.has(e.name) && !e.name.startsWith('.') || e.name === '.github');
    const count = (d) => { try {
        return fs.readdirSync(path.join(cwd, d)).length;
    }
    catch {
        return 0;
    } };
    L.push('top level: ' + entries.map((e) => (e.isDirectory() ? `${e.name}/ (${count(e.name)})` : e.name)).slice(0, 40).join(', '));
    const g = cp.spawnSync('git', ['log', '-5', '--format=%s'], { cwd, encoding: 'utf8' });
    if (g.status === 0 && g.stdout.trim())
        L.push('recent commits: ' + g.stdout.trim().split('\n').join(' | '));
    L.push(`CLAUDE.md: ${has(cwd, 'CLAUDE.md') ? 'yes' : 'no'}, AGENTS.md: ${has(cwd, 'AGENTS.md') ? 'yes' : 'no'}, handover.md: ${has(cwd, 'handover.md') ? 'yes' : 'no'}, coding-standards/: ${has(cwd, 'coding-standards') ? 'yes' : 'no'}`);
    return L;
}
function main(argv) {
    const cwd = (() => { const i = argv.indexOf('--cwd'); return i >= 0 ? path.resolve(argv[i + 1]) : process.cwd(); })();
    const rest = argv.filter((a, i) => a !== '--cwd' && argv[i - 1] !== '--cwd');
    const cmd = rest[0];
    if (!cmd) {
        const s = layoutState(cwd);
        console.log(s.complete ? 'project layout: complete' : `project layout: ${s.missing.length === Object.keys(exports.TEMPLATES).length + DIRS.length ? 'not created' : `${s.missing.length} part(s) missing`}`);
        console.log('options:\n  init     create the project-context/ and findings/ folders (missing parts only, never overwrites)\n  analyze  read the project, say what it is and what is where, and fill the indexes');
        console.log(`recommended: ${s.complete ? 'analyze' : 'init'}`);
        return 0;
    }
    if (cmd === 'init') {
        const r = init(cwd);
        console.log(`init: ${r.created.length} created, ${r.kept.length} already there`);
        for (const c of r.created)
            console.log('  + ' + c);
        if (r.gitignoreUpdated)
            console.log('  .gitignore: added project-context/ (private docs are never committed)');
        if (r.missing.length)
            console.log(`  not created here: ${r.missing.join(', ')} (the installer and the handover skill own them)`);
        console.log('next: drop files into the folders, then run /ctx analyze');
        return 0;
    }
    if (cmd === 'analyze') {
        const s = layoutState(cwd);
        if (!s.complete)
            console.log(`note: ${s.missing.length} part(s) of the layout are missing; run /ctx init first to create them`);
        console.log('== project survey');
        for (const l of survey(cwd))
            console.log(l);
        console.log('== changed files in project-context/');
        const c = scan(['changed', ...rest.slice(1)], cwd);
        console.log(c.out || 'nothing to analyze');
        return 0;
    }
    const r = scan(rest, cwd);
    console.log(r.out);
    return r.code;
}
if (require.main === module)
    process.exitCode = main(process.argv.slice(2));
