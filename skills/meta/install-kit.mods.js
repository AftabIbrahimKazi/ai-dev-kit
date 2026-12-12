"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadModTable = loadModTable;
exports.parseModsFlag = parseModsFlag;
exports.unmetNeeds = unmetNeeds;
exports.notReady = notReady;
exports.resolveRequest = resolveRequest;
exports.offerable = offerable;
exports.hintList = hintList;
exports.gaps = gaps;
exports.skillsNeededBy = skillsNeededBy;
const fs = require("node:fs");
const path = require("node:path");
function loadModTable(dir) {
    return JSON.parse(fs.readFileSync(path.join(dir, 'install-kit.mods.json'), 'utf8')).mods;
}
function parseModsFlag(v) {
    const s = v.trim();
    if (s === 'none' || s === 'off' || s === '')
        return { kind: 'none' };
    if (s === 'recommended')
        return { kind: 'recommended' };
    if (s === 'all')
        return { kind: 'all' };
    return { kind: 'list', names: s.split(',').map((x) => x.trim()).filter(Boolean) };
}
function unmetNeeds(spec, ctx) {
    const out = [];
    const n = spec.needs || {};
    for (const s of n.skills || [])
        if (!ctx.skills.has(s))
            out.push(`the ${s} skill is not installed`);
    if (n.standards && !ctx.standards)
        out.push('the kit coding standards are not installed (install with --standards)');
    if (n.marker && !ctx.marker)
        out.push('no context code is set (pass --context-code or install the standards)');
    if (n.file && !ctx.hasFile(n.file))
        out.push(`${n.file} does not exist in the project`);
    return out;
}
function notReady(spec, ctx) {
    if (spec.ready === 'laya' && !ctx.ready('laya'))
        return 'Laya is not set up (run the install with --laya, or: node skills/addons/system1-prefilter.laya-ctl.js setup)';
    return undefined;
}
function resolveRequest(table, req, ctx, pullable) {
    const res = { names: [], pull: [], skipped: [], unknown: [] };
    if (req.kind === 'none')
        return res;
    if (req.kind === 'list') {
        for (const name of req.names) {
            const spec = table[name];
            if (!spec) {
                res.unknown.push(name);
                continue;
            }
            const missing = (spec.needs?.skills || []).filter((s) => !ctx.skills.has(s));
            const cannot = missing.filter((s) => !pullable(s));
            if (cannot.length) {
                res.skipped.push({ name, reason: `the ${cannot.join(', ')} skill is not installed (install it first: install-kit install --skills ${cannot.join(',')})` });
                continue;
            }
            const rest = unmetNeeds({ ...spec, needs: { ...spec.needs, skills: [] } }, ctx);
            if (rest.length) {
                res.skipped.push({ name, reason: rest.join('; ') });
                continue;
            }
            for (const s of missing)
                if (!res.pull.includes(s))
                    res.pull.push(s);
            res.names.push(name);
        }
        return res;
    }
    for (const [name, spec] of Object.entries(table)) {
        if (req.kind === 'recommended' && !spec.auto)
            continue;
        const why = unmetNeeds(spec, ctx);
        if (why.length) {
            if (req.kind === 'all')
                res.skipped.push({ name, reason: why.join('; ') });
            continue;
        }
        res.names.push(name);
    }
    return res;
}
function offerable(table, ctx) {
    return Object.entries(table)
        .filter(([name, spec]) => !ctx.enabled(name) && !ctx.declined.has(name) && !unmetNeeds(spec, ctx).length && !notReady(spec, ctx))
        .map(([name]) => name);
}
function hintList(table, ctx, core) {
    return offerable(table, ctx).filter((name) => {
        const spec = table[name];
        const skills = spec.needs?.skills || [];
        return spec.auto || (skills.length > 0 && skills.some((s) => !core.includes(s)));
    });
}
function gaps(table, ctx) {
    const out = [];
    for (const [name, spec] of Object.entries(table)) {
        if (!ctx.enabled(name))
            continue;
        const why = unmetNeeds(spec, ctx);
        if (why.length)
            out.push({ name, reason: why.join('; ') });
    }
    return out;
}
function skillsNeededBy(table, names) {
    const out = new Set();
    for (const n of names)
        for (const s of table[n]?.needs?.skills || [])
            out.add(s);
    return [...out];
}
