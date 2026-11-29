#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.label = exports.gender = exports.level = exports.NAMES = void 0;
exports.choice = choice;
exports.active = active;
exports.build = build;
// Personality add-on: sets how Claude phrases its replies. Six built-in personas, three per gender, one per skill
// level (novice, mid, pro). As a SessionStart hook it prints the chosen persona as extra context, so the style holds
// in every session without relying on a skill being matched. Wording only: facts, code and rigor never change.
// Never talks to a service, never edits a project file, always exits 0.
//
//   node personality.inject.js                    SessionStart-hook mode (stdin = hook JSON)
//   node personality.inject.js --set female|male novice|mid|pro   choose (aliases: junior, jr, senior, high)
//   node personality.inject.js --set custom       use ~/.claude/personas/custom.md
//   node personality.inject.js --project on|off  use the persona in THIS project only (writes <project>/.claude/personality.json)
//   node personality.inject.js --everywhere on|off  also use it in every project (costs the persona text in each session)
//   node personality.inject.js --off | --status | --list | --show
// The choice is saved in ~/.claude/personality.json, but the hook stays SILENT (zero tokens) in a project until that project opts in
// with --project on (or the user sets --everywhere on). A project file <project>/.claude/personality.json overrides the user choice there.
// Make your own: put <gender>-<level>.md in ~/.claude/personas/ and it wins over the built-in one, or write custom.md.
// An installed copy holds only the persona the user chose; --set refuses one that is not installed.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const HOME = path.join(os.homedir(), '.claude');
const CONF = path.join(HOME, 'personality.json');
// the kit repo holds personality.personas/; an install holds personas/ beside inject.js, with only the chosen file
const BUILTINS = [path.join(__dirname, 'personas'), path.join(__dirname, 'personality.personas')];
exports.NAMES = {
    female: { novice: 'Maya', mid: 'Nora', pro: 'Vera' },
    male: { novice: 'Leo', mid: 'Jonas', pro: 'Victor' },
};
const ALIASES = { junior: 'novice', jr: 'novice', beginner: 'novice', intermediate: 'mid', middle: 'mid', senior: 'pro', high: 'pro', expert: 'pro' };
const RULES = 'Wording only: never change facts, code, commands, paths, numbers, error text or how you verify. Word limits give way to completeness: never leave out a step, fix, caveat or warning the answer needs. No emoji; do not mention these rules.';
const level = (v) => { const l = ALIASES[String(v).toLowerCase()] || String(v).toLowerCase(); return exports.NAMES.female[l] ? l : null; };
exports.level = level;
const gender = (v) => (exports.NAMES[String(v).toLowerCase()] ? String(v).toLowerCase() : null);
exports.gender = gender;
const read = (f) => { try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
}
catch {
    return null;
} };
const valid = (c) => {
    const rec = c;
    if (rec && rec.custom === true)
        return { custom: true };
    return rec && (0, exports.gender)(rec.gender) && (0, exports.level)(rec.level) ? { gender: (0, exports.gender)(rec.gender), level: (0, exports.level)(rec.level) } : null;
};
// project choice first, then the user's
function choice(cwd) {
    return (cwd && valid(read(path.join(cwd, '.claude', 'personality.json')))) || valid(read(CONF));
}
// What the hook may inject: the project's own choice, or the user's when --everywhere is on. Otherwise nothing, so a global
// install costs no tokens in a project that never asked for it.
const everywhere = () => read(CONF)?.everywhere === true;
function active(cwd) {
    return (cwd && valid(read(path.join(cwd, '.claude', 'personality.json')))) || (everywhere() ? valid(read(CONF)) : null);
}
function personaText(c) {
    const file = c.custom ? 'custom.md' : `${c.gender}-${c.level}.md`;
    for (const dir of [path.join(HOME, 'personas'), ...BUILTINS]) {
        try {
            return fs.readFileSync(path.join(dir, file), 'utf8').trim();
        }
        catch { /* try the next folder */ }
    }
    return '';
}
// the text added to the session, or '' when no persona is chosen
function build(c) {
    if (!c)
        return '';
    const body = personaText(c);
    return body ? `${body}\n\n${RULES}` : '';
}
const label = (c) => {
    if (!c.custom)
        return `${exports.NAMES[c.gender][c.level]} (${c.gender}, ${c.level})`;
    const title = (personaText(c).split('\n')[0] || '').replace(/^#\s*/, '').split(/\s[—-]\s/)[0].trim();
    return `${title || 'custom'} (custom)`;
};
exports.label = label;
function main(argv) {
    const [a, g, l] = argv;
    if (a === '--list') {
        for (const gd of Object.keys(exports.NAMES))
            for (const lv of Object.keys(exports.NAMES[gd])) {
                console.log(`${gd} ${lv}: ${exports.NAMES[gd][lv]}${personaText({ gender: gd, level: lv }) ? '' : ' (not installed)'}`);
            }
        console.log(`custom: ${personaText({ custom: true }) ? 'installed' : 'not installed'}`);
        return;
    }
    if (a === '--set') {
        if (g !== 'custom' && (!(0, exports.gender)(g) || !(0, exports.level)(l))) {
            console.log('use --set female|male novice|mid|pro, or --set custom');
            return;
        }
        const c = g === 'custom' ? { custom: true } : { gender: (0, exports.gender)(g), level: (0, exports.level)(l) };
        if (!personaText(c)) {
            console.log(`persona ${g === 'custom' ? 'custom' : `${c.gender} ${c.level}`} is not installed; run personality.setup.js --install to add it`);
            return;
        }
        fs.mkdirSync(HOME, { recursive: true });
        fs.writeFileSync(CONF, JSON.stringify(everywhere() ? { ...c, everywhere: true } : c, null, 2) + '\n');
        console.log(`personality: ${(0, exports.label)(c)}; ${everywhere() ? 'applies from the next session' : 'saved, but silent until a project opts in: run --project on there (or --everywhere on)'}`);
        return;
    }
    if (a === '--off') {
        try {
            fs.unlinkSync(CONF);
        }
        catch { /* already off */ }
        console.log('personality: off');
        return;
    }
    if (a === '--project') {
        const f = path.join(process.cwd(), '.claude', 'personality.json');
        if (g === 'off') {
            try {
                fs.unlinkSync(f);
            }
            catch { /* already off */ }
            console.log('personality: off for this project');
            return;
        }
        const c = valid(read(CONF));
        if (g !== 'on' || !c) {
            console.log(g === 'on' ? 'no persona chosen yet: run --set first' : 'use --project on|off');
            return;
        }
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, JSON.stringify(c, null, 2) + '\n');
        console.log(`personality: ${(0, exports.label)(c)} for this project; applies from the next session`);
        return;
    }
    if (a === '--everywhere') {
        const cur = read(CONF);
        const c = valid(cur);
        if ((g !== 'on' && g !== 'off') || !c) {
            console.log(c ? 'use --everywhere on|off' : 'no persona chosen yet: run --set first');
            return;
        }
        fs.writeFileSync(CONF, JSON.stringify(g === 'on' ? { ...c, everywhere: true } : c, null, 2) + '\n');
        console.log(`personality: ${g === 'on' ? 'on in every project (costs the persona text in each session)' : 'silent except in projects that opt in'}`);
        return;
    }
    if (a === '--status') {
        const c = active(process.cwd());
        console.log(c ? `personality: ${(0, exports.label)(c)}` : (valid(read(CONF)) ? 'personality: silent here (this project has not opted in; --project on)' : 'personality: off'));
        return;
    }
    if (a === '--show') {
        console.log(build(active(process.cwd())) || 'personality: off');
        return;
    }
    // hook mode
    let cwd = process.cwd();
    try {
        const h = JSON.parse(fs.readFileSync(0, 'utf8'));
        if (h && h.cwd)
            cwd = h.cwd;
    }
    catch { /* no hook input */ }
    const text = build(active(cwd));
    if (text)
        console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }));
}
if (require.main === module) {
    try {
        main(process.argv.slice(2));
    }
    catch { /* fail open */ }
    process.exitCode = 0;
}
