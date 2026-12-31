"use strict";
// Suggests the kit feature that fits a plain request, for hook.js. The script shortlists by word overlap, the local Laya
// model picks, and the script checks the pick before anything is said: it must be among the script's own top 3. When both
// name the same feature the note says to use it; otherwise it only says it may fit. No hosted model, no tokens unless a
// note is added. Without Laya the script alone speaks, at a higher bar; an installed Laya is started in the background.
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
exports.SCRIPT_MIN = exports.LAYA_MIN = void 0;
exports.choose = choose;
exports.askLaya = askLaya;
exports.suggest = suggest;
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const node_child_process_1 = require("node:child_process");
exports.LAYA_MIN = 0.4;
exports.SCRIPT_MIN = 12;
const sibling = (here, name) => {
    const short = path.join(here, `${name}.js`);
    return require(fs.existsSync(short) ? short : path.join(here, `skill-scope.${name}.js`));
};
/** The script's check on the model's pick. scores is null when Laya could not be asked. */
function choose(hits, scores) {
    if (!hits.length)
        return null;
    if (!scores)
        return hits[0].score >= exports.SCRIPT_MIN ? { hit: hits[0], sure: false } : null;
    const best = [...hits].sort((a, b) => (scores[b.name] ?? 0) - (scores[a.name] ?? 0))[0];
    const rank = hits.indexOf(best);
    return (scores[best.name] ?? 0) >= exports.LAYA_MIN && rank < 3 ? { hit: best, sure: rank === 0 } : null;
}
function layaBase() {
    if (process.env.SYSTEM1_API_KEY)
        return null; // a hosted provider is configured: never send prompts to it from a hook
    const base = process.env.SYSTEM1_BASE_URL || `http://127.0.0.1:${process.env.LAYA_PORT || '8000'}`;
    return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(base) ? base.replace(/\/$/, '') : null;
}
async function askLaya(request, hits) {
    const base = layaBase();
    if (!base)
        return null;
    try {
        const questions = Object.fromEntries(hits.map((h) => [h.name, { type: 'noul', instructions: `Is the user asking for this: ${h.plain}?` }]));
        const r = await fetch(`${base}/v1/systemone/batch`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ states: [`Request: ${request.slice(0, 1500)}`], questions }), signal: AbortSignal.timeout(4000),
        });
        const answers = (await r.json()).results[0].answers;
        return Object.fromEntries(hits.map((h) => [h.name, answers[h.name]?.noul ?? 0]));
    }
    catch {
        return null;
    }
}
// At most one start attempt per 10 minutes, only where Laya is already set up. Never installs or downloads it.
function startLaya(cwd) {
    if (process.env.KIT_LAYA_AUTOSTART === '0' || !layaBase())
        return;
    const home = os.homedir();
    const ctl = path.join(home, '.ai-dev-kit', 'mcp', 'laya-ctl.js');
    const mark = path.join(cwd, '.ai-dev-kit', 'laya-start');
    if (!fs.existsSync(ctl) || !fs.existsSync(path.join(home, '.ai-dev-kit', 'laya', 'venv')))
        return;
    try {
        if (Date.now() - fs.statSync(mark).mtimeMs < 600000)
            return;
    }
    catch { /* first try */ }
    fs.mkdirSync(path.dirname(mark), { recursive: true });
    fs.writeFileSync(mark, '');
    (0, node_child_process_1.spawn)(process.execPath, [ctl, 'start'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}
function howTo(cwd, name, kinds) {
    if (kinds.includes('command'))
        return `run /${name}`;
    for (const d of ['skills', 'archived-skills'])
        if (fs.existsSync(path.join(cwd, '.claude', d, name, 'SKILL.md')))
            return `read .claude/${d}/${name}/SKILL.md and follow it`;
    return kinds.includes('mod') ? 'it is a mod: offer to install it' : `load the ${name} skill`;
}
/** The note to add to the context, or null. Each feature is named once per session. */
async function suggest(request, cwd, session, here = __dirname) {
    const text = request.trim();
    if (text.length < 12 || text.startsWith('/') || text.startsWith('<'))
        return null;
    const catalog = sibling(here, 'catalog');
    const match = sibling(here, 'match');
    const root = path.basename(here) === 'skill-scope' ? cwd : path.join(here, '..', '..');
    const all = catalog.catalog(root, catalog.loadPlain(here));
    const hits = match.shortlist(text, all, match.loadExtra(), 5).filter((h) => h.plain);
    if (!hits.length)
        return null;
    const scores = await askLaya(text, hits);
    if (!scores)
        startLaya(cwd);
    const picked = choose(hits, scores);
    if (!picked)
        return null;
    const state = path.join(cwd, '.ai-dev-kit', 'suggested.json');
    let seen = {};
    try {
        seen = JSON.parse(fs.readFileSync(state, 'utf8'));
    }
    catch { /* first time */ }
    const done = seen[session] ?? [];
    const { name, plain } = picked.hit;
    let loaded = []; // already named by hook.js as an archived skill to read
    try {
        loaded = JSON.parse(fs.readFileSync(path.join(cwd, '.ai-dev-kit', 'on-demand.json'), 'utf8'))[session] ?? [];
    }
    catch { /* none */ }
    if (done.includes(name) || loaded.includes(name))
        return null;
    fs.mkdirSync(path.dirname(state), { recursive: true });
    fs.writeFileSync(state, JSON.stringify({ ...seen, [session]: [...done, name] }));
    const how = howTo(cwd, name, all.find((f) => f.name === name)?.kinds ?? []);
    return picked.sure
        ? `The kit has a feature for this request: ${name} (${plain}). Use it rather than doing the work by hand: ${how}. Tell the user you used it. Ask before it changes files the request did not ask to change.`
        : `The kit may have a feature for this request: ${name} (${plain}). If it fits, ${how}; if not, ignore this.`;
}
