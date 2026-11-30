#!/usr/bin/env node
"use strict";
// UserPromptSubmit hook for the kit's read-only help commands. When the typed prompt is one of them (/kit, /role with no
// name, /archive list|active|archived, /untrack list, /githooks, /api-mode with no argument, /perf, and the read-only forms of /ctx, /diagram, /e2e,
// /eta (reads the recorded estimate), /optimize-assets, /responsive-check, /kaggle, /commit-check and /test; a failing /test is passed on to the model), this runs the script itself, files the
// full output in <project>/.ai-dev-kit/outbox/ and blocks the prompt with a short message. The model is never called, so the
// command costs no tokens and nothing is added to the session. The kit-status VS Code extension shows the outbox.
//
// Fails open: an unknown command, a state-changing form, a missing script, a non-zero exit or any error prints nothing, and the
// prompt goes on to the normal slash command (which still works in front ends without hooks). Plain Node, no network.
//
//   settings.json: { "hooks": { "UserPromptSubmit": [ { "hooks": [ { "type": "command", "command": "node .claude/skills/skill-scope/hook.js" } ] } ] } }
//   stdin: the hook JSON ({ prompt, cwd, ... }). stdout: {"decision":"block","reason":...} or nothing. Exit code is always 0.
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
exports.route = route;
exports.handle = handle;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const node_child_process_1 = require("node:child_process");
const RUN = (skill, file, words) => ({ skill: 'skill-scope', file: 'auto.js', args: ['run', skill, file, ...words] });
// A matched command: the script to run, or null when this form changes state (or is not handled) and must reach the model.
function route(prompt) {
    const m = /^\/([a-z][a-z0-9-]*)(?:\s+([\s\S]*))?$/i.exec(prompt.trim());
    if (!m)
        return null;
    const cmd = m[1].toLowerCase();
    const rest = (m[2] ?? '').trim();
    const words = rest ? rest.split(/\s+/) : [];
    switch (cmd) {
        case 'kit': return { skill: 'skill-scope', file: 'kit.js', args: words }; // every form is read-only, `role <name>` included (it filters the table)
        case 'role': return words.length === 0 ? { skill: 'skill-scope', file: 'role.js', args: ['list'] } : null;
        case 'archive': return words.length === 1 && ['list', 'active', 'archived'].includes(words[0]) ? { skill: 'skill-scope', file: 'auto.js', args: ['archive', words[0]] } : null;
        case 'untrack': return words.length === 1 && words[0] === 'list' ? { skill: 'untrack', file: 'hide.js', args: ['list'] } : null;
        case 'githooks': return words.length === 0 ? { skill: 'pre-commit', file: 'install-hook.js', args: ['status'] } : null;
        case 'api-mode': return words.length === 0 || (words.length === 1 && words[0] === '--doctor') ? { skill: 'skill-scope', file: 'api-mode.js', args: words } : null;
        case 'eta': return words.length === 0 ? { skill: 'plan-first', file: 'eta.js', args: ['show'] } : null; // the estimate is recorded by `eta.js set`, so the answer needs no model
        case 'perf': return { skill: 'skill-scope', file: 'auto.js', args: ['run', 'perf-audit', 'weigh.js', '--summary', ...words] };
        // Read-only forms of the script commands. A form that writes files, asks the user something or needs judgment is not listed.
        case 'ctx': return words.length === 1 && ['status', 'detect'].includes(words[0]) ? { skill: 'project-context', file: 'layout.js', args: words } : null;
        case 'diagram': return ['detect', 'check', 'icons'].includes(words[0]) ? { skill: 'diagram', file: 'cli.js', args: words, okExit: [0, 1] } : null; // exit 1 = nothing recognised / spec problems, printed as the answer
        case 'e2e': return words.length === 0 || (words.length === 1 && ['status', 'drivers'].includes(words[0])) ? RUN('e2e-scaffold', 'init.js', words) : null;
        case 'optimize-assets': return ['tools', 'refs'].includes(words[0]) ? RUN('optimize-assets', 'convert.js', words) : null;
        case 'responsive-check': return words.includes('--detect') ? RUN('responsive-check', 'probes.js', words) : null;
        case 'kaggle': return words.length === 1 && ['status', 'usage'].includes(words[0]) ? { skill: 'kaggle', file: 'cli.js', args: words } : null;
        case 'commit-check': return /["']/.test(rest) ? null : { skill: 'pre-commit', file: 'check.js', args: ['--staged', '--no-fail', '--verdict', '--version-check', ...words] };
        case 'test': return /["']/.test(rest) ? null : { skill: 'test-run', file: 'cli.js', args: words, timeout: 300000, passThrough: /NEEDS APPROVAL|DELEGATE to ONE/ };
        default: return null;
    }
}
// Installed layout: <skills>/<skill>/<file>. The kit's own source layout prefixes the name: skills/<group>/<skill>.<file>.
function find(here, skill, file) {
    const parent = path.join(here, '..');
    const direct = [path.join(parent, skill, file), ...(skill === 'skill-scope' ? [path.join(here, file)] : [])];
    for (const c of direct)
        if (fs.existsSync(c))
            return c;
    try {
        for (const g of fs.readdirSync(parent)) {
            const c = path.join(parent, g, `${skill}.${file}`);
            if (fs.existsSync(c))
                return c;
        }
    }
    catch { /* none */ }
    return null;
}
const INLINE_MAX = 1500; // the message is shown to the user and never enters the context, so only the very long outputs go to the file
/** Runs the matched script and files its output. Null means "let the prompt through". */
function handle(prompt, cwd, here = __dirname) {
    const r = route(prompt);
    if (!r)
        return null;
    const script = find(here, r.skill, r.file);
    if (!script)
        return null;
    const run = (0, node_child_process_1.spawnSync)(process.execPath, [script, ...r.args], { cwd, encoding: 'utf8', timeout: r.timeout ?? 30000 });
    const out = `${run.stdout ?? ''}`.trim();
    if (!(r.okExit ?? [0]).includes(run.status ?? -1) || !out)
        return null;
    if (r.passThrough && r.passThrough.test(out))
        return null;
    const dir = path.join(cwd, '.ai-dev-kit', 'outbox');
    fs.mkdirSync(dir, { recursive: true });
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${prompt.trim().split(/\s+/)[0].slice(1)}.json`;
    const file = path.join(dir, name);
    fs.writeFileSync(file, JSON.stringify({ ts: new Date().toISOString(), command: prompt.trim(), output: out }, null, 1));
    const ex = path.join(cwd, '.git', 'info', 'exclude');
    try {
        if (fs.existsSync(path.dirname(ex))) {
            const cur = fs.existsSync(ex) ? fs.readFileSync(ex, 'utf8') : '';
            if (!cur.split(/\r?\n/).includes('.ai-dev-kit/'))
                fs.appendFileSync(ex, (cur && !cur.endsWith('\n') ? '\n' : '') + '.ai-dev-kit/\n');
        }
    }
    catch { /* the output is filed; only the git exclude failed */ }
    const reason = out.length <= INLINE_MAX ? out : `${out.split('\n')[0].slice(0, 160)}\n(${out.length} chars; full output: ${file})`;
    return { reason, file };
}
function main() {
    let raw = '';
    try {
        raw = fs.readFileSync(0, 'utf8');
    }
    catch {
        return;
    }
    try {
        const j = JSON.parse(raw);
        const res = handle(j.prompt ?? '', j.cwd || process.cwd());
        if (res)
            process.stdout.write(JSON.stringify({ decision: 'block', reason: res.reason }));
    }
    catch { /* fail open */ }
}
if (require.main === module)
    main();
