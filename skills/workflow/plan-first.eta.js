#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseRange = parseRange;
exports.show = show;
// Keeps the task's time estimate in one small file so /eta can answer from a hook with no model call and nothing added to the chat.
// The model records an estimate when it gives one (plan-first's rule); the user's /eta then reads it. Plain Node, no dependencies.
//
//   node eta.js set "<range, e.g. 8-12 min>" [--task "<what>"] [--checkpoint "<active checkpoint, with its own estimate>"] [--why "<why it changed>"]
//   node eta.js show     what is running, time left as a range, the active checkpoint, whether the estimate changed
//   node eta.js clear    task finished
// File: <project>/.ai-dev-kit/eta.json (git-excluded with the rest of .ai-dev-kit by the help hook). Exit 0 always for show.
const fs = require("node:fs");
const path = require("node:path");
const file = () => path.join(process.env.AI_DEV_KIT_ETA_DIR || process.cwd(), '.ai-dev-kit', 'eta.json');
const read = () => { try {
    return JSON.parse(fs.readFileSync(file(), 'utf8'));
}
catch {
    return null;
} };
const flag = (a, n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
// "8-12 min", "10 min", "1-2 h" -> [low, high] in minutes; null when it is not a range.
function parseRange(s) {
    const m = /(\d+(?:\.\d+)?)\s*(?:-|–|to)?\s*(\d+(?:\.\d+)?)?\s*(h|hr|hrs|hour|hours|m|min|mins|minutes)?/i.exec(s);
    if (!m)
        return null;
    const k = m[3] && /^h/i.test(m[3]) ? 60 : 1;
    const lo = Number(m[1]) * k;
    const hi = (m[2] ? Number(m[2]) : Number(m[1])) * k;
    return [Math.min(lo, hi), Math.max(lo, hi)];
}
const fmt = (n) => (n >= 90 ? `${(n / 60).toFixed(1).replace(/\.0$/, '')} h` : `${Math.round(n)} min`);
function show(e, now) {
    if (!e || !e.history.length)
        return 'No time estimate recorded for this session. The estimate is given when a task over 5 minutes starts; it appears here once it is.';
    const last = e.history[e.history.length - 1];
    const spent = Math.max(0, (now - Date.parse(e.startedAt)) / 60000);
    const r = parseRange(last.range);
    const lines = [];
    lines.push(`Running: ${e.task || '(task not named)'}`);
    if (r) {
        const loLeft = Math.max(0, r[0] - spent);
        const hiLeft = Math.max(0, r[1] - spent);
        lines.push(`Estimate: ${last.range} in total, ${fmt(spent)} spent, ${hiLeft === 0 ? 'past the estimate' : `about ${Math.round(loLeft)}-${fmt(hiLeft)} left`}`);
    }
    else
        lines.push(`Estimate: ${last.range} (${fmt(spent)} spent)`);
    lines.push(`Checkpoint: ${last.checkpoint || 'none recorded'}`);
    if (e.history.length > 1) {
        const first = e.history[0];
        lines.push(`Changed: first said ${first.range}, now ${last.range}${last.why ? ' (' + last.why + ')' : ''}`);
    }
    else
        lines.push('Changed: no, still the first estimate');
    lines.push('A judgment call, not a measurement.');
    return lines.join('\n');
}
function main() {
    const a = process.argv.slice(2);
    const cmd = a[0];
    if (cmd === 'set' && a[1]) {
        const cur = read();
        const task = flag(a, '--task');
        const e = cur && !flag(a, '--new') ? cur : { startedAt: new Date().toISOString(), history: [] };
        if (task)
            e.task = task;
        e.history.push({ at: new Date().toISOString(), range: a[1], checkpoint: flag(a, '--checkpoint') ?? e.history[e.history.length - 1]?.checkpoint, why: flag(a, '--why') });
        fs.mkdirSync(path.dirname(file()), { recursive: true });
        fs.writeFileSync(file(), JSON.stringify(e, null, 1));
        console.log('recorded');
    }
    else if (cmd === 'clear') {
        try {
            fs.rmSync(file());
        }
        catch { /* none */ }
        console.log('cleared');
    }
    else if (cmd === 'show' || !cmd)
        console.log(show(read(), Date.now()));
    else {
        console.error('usage: eta.js set "<range>" [--task t] [--checkpoint c] [--why w] [--new] | show | clear');
        process.exitCode = 2;
    }
}
if (require.main === module)
    main();
