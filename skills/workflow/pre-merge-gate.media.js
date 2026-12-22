#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RANGES = void 0;
exports.normalize = normalize;
exports.mediaChecks = mediaChecks;
const CSS_FILE = /\.(css|scss|sass|less|pcss)(\.liquid)?$/i;
const MARKUP_FILE = /\.(html?|php|vue|svelte|astro|twig|liquid)$/i;
const CODE_FILE = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i;
exports.RANGES = [
    '(max-width:575.98px)',
    '(min-width:576px)and(max-width:767.98px)',
    '(min-width:768px)and(max-width:991.98px)',
    '(min-width:992px)and(max-width:1199.98px)',
    '(min-width:1200px)and(max-width:1399.98px)',
    '(min-width:1400px)and(max-width:1919.98px)',
    '(min-width:1920px)',
];
const REDUCED_MOTION = /^\(prefers-reduced-motion:[a-z-]+\)$/;
const blank = (s) => s.replace(/[^\n]/g, ' ');
const uncomment = (s) => s.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, blank);
function normalize(query) {
    return query.toLowerCase().trim().replace(/^(only\s+)?screen\s+and\s+/, '').replace(/\s+/g, '').split('and(').map((p, i) => (i ? '(' + p : p)).sort((a, b) => Number(b.startsWith('(min')) - Number(a.startsWith('(min'))).join('and');
}
function problem(query) {
    if (query.includes(','))
        return 'grouped media queries; write one standard range per query';
    const q = normalize(query);
    if (exports.RANGES.includes(q) || REDUCED_MOTION.test(q))
        return null;
    return `"${query.trim().replace(/\s+/g, ' ')}" is not one of the seven standard ranges`;
}
function styleOnly(text) {
    let out = '';
    let at = 0;
    for (const m of text.matchAll(/(<style\b[^>]*>|\{%-?\s*(?:style|stylesheet)\s*-?%\})([\s\S]*?)(<\/style>|\{%-?\s*end(?:style|stylesheet)\s*-?%\})/gi)) {
        const start = m.index + m[1].length;
        out += blank(text.slice(at, start)) + m[2];
        at = start + m[2].length;
    }
    return out + blank(text.slice(at));
}
function mediaChecks(rel, text) {
    const out = [];
    const isCss = CSS_FILE.test(rel);
    const isMarkup = !isCss && MARKUP_FILE.test(rel);
    if (!isCss && !isMarkup && !CODE_FILE.test(rel))
        return out;
    const clean = uncomment(text);
    const line = (i) => clean.slice(0, i).split('\n').length;
    const add = (i, msg) => { out.push({ file: rel, line: line(i), rule: 'css-17', msg }); };
    if (isCss || isMarkup) {
        const css = isCss ? clean : styleOnly(clean);
        const seen = new Map();
        for (const m of css.matchAll(/@media(?![\w-])([^{};]*)\{/gi)) {
            const bad = problem(m[1]);
            if (bad)
                add(m.index, bad);
            const key = normalize(m[1]);
            const first = seen.get(key);
            if (first)
                add(m.index, `same media query already opened on line ${first}; merge the rules into that block`);
            else
                seen.set(key, line(m.index));
        }
    }
    const inline = isMarkup ? [/\smedia\s*=\s*(["'])([^"']*width[^"']*)\1/gi, /matchMedia\(\s*(["'`])([^"'`]*width[^"'`]*)\1/g] : isCss ? [] : [/matchMedia\(\s*(["'`])([^"'`]*width[^"'`]*)\1/g];
    for (const re of inline)
        for (const m of clean.matchAll(re)) {
            const bad = problem(m[2]);
            if (bad)
                add(m.index, bad);
        }
    return out;
}
