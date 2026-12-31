"use strict";
// Script shortlist for the feature catalog: which features might do what a request asks, by word overlap. Rare words count
// for more (IDF), and a hit in a name or trigger word counts for more than one in a long description. No model, no network.
//
//   node skill-scope.match.js [-n 5] <request words...>
//
// Exit codes: 0 done (no lines = nothing matches), 2 no request given.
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
exports.words = words;
exports.shortlist = shortlist;
exports.loadExtra = loadExtra;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const STOP = new Set(('a an and any are as at be before by can could do does for from has have how i if in into is it its just me my no not now of off on one or our out ' +
    'please so some that the their them then there these this those to too up us use used using want was we what when where which who why will with would you your ' +
    'add make change get put set need new feature project file kit claude skill mod command load trigger user').split(' '));
function words(text) {
    return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
        .filter((w) => w.length > 1 && !STOP.has(w))
        .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w.replace(/s$/, '')));
}
function shortlist(request, features, extra = {}, n = 5) {
    const docs = features.map((f) => {
        const weight = new Map();
        const put = (text, w) => { for (const t of words(text))
            weight.set(t, Math.max(weight.get(t) ?? 0, w)); };
        put(f.about, 1);
        put(f.plain, 2);
        put([f.name, ...(extra[f.name] ?? [])].join(' '), 3);
        return { f, weight };
    });
    const seen = new Map();
    for (const d of docs)
        for (const t of d.weight.keys())
            seen.set(t, (seen.get(t) ?? 0) + 1);
    const asked = [...new Set(words(request))];
    return docs
        .map(({ f, weight }) => ({ name: f.name, plain: f.plain, score: asked.reduce((s, t) => s + (weight.get(t) ?? 0) * Math.log(docs.length / (seen.get(t) ?? docs.length)), 0) }))
        .filter((h) => h.score > 0)
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
        .slice(0, n);
}
// Installed, companions lose the skill prefix; in the library they keep it.
const sibling = (installed, library) => path.join(__dirname, fs.existsSync(path.join(__dirname, installed)) ? installed : library);
function loadExtra() {
    try {
        const t = JSON.parse(fs.readFileSync(sibling('triggers.json', 'skill-scope.triggers.json'), 'utf8'));
        return Object.fromEntries(Object.entries(t.skills).map(([k, v]) => [k, Array.isArray(v) ? v : v.triggers]));
    }
    catch {
        return {};
    }
}
function main() {
    const args = process.argv.slice(2);
    let n = 5;
    const i = args.indexOf('-n');
    if (i >= 0) {
        n = Number(args[i + 1]) || 5;
        args.splice(i, 2);
    }
    if (!args.length) {
        console.error('usage: node skill-scope.match.js [-n 5] <request words...>');
        process.exitCode = 2;
        return;
    }
    const c = require(sibling('catalog.js', 'skill-scope.catalog.js'));
    const up = path.basename(__dirname) === 'skill-scope' ? ['..', '..', '..'] : ['..', '..'];
    for (const h of shortlist(args.join(' '), c.catalog(path.join(__dirname, ...up), c.loadPlain()), loadExtra(), n))
        console.log(`${h.name}\t${h.score.toFixed(1)}\t${h.plain}`);
}
if (require.main === module)
    main();
