#!/usr/bin/env node
"use strict";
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
exports.configuredKeys = configuredKeys;
exports.backendsLine = backendsLine;
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const FEATURES = [
    { skill: 'test-run', keys: ['UNIFIED_API_KEY'], use: 'run tests with it (free router condenses failures)' },
    { skill: 'web-search', keys: ['UNIFIED_API_KEY'], use: 'quick web searches' },
    { skill: 'web-digest', keys: ['UNIFIED_API_KEY'], use: 'questions about one public URL' },
    { skill: 'kaggle', keys: ['KAGGLE_API_KEY', 'KAGGLE_API_TOKEN'], use: 'run a finished plan on a free GPU' },
    { skill: 'mcp-manager', keys: ['GEMINI_API_KEY', 'CLOUDFLARE_API_TOKEN', 'STITCH_API_KEY'], use: 'image generation and design tools' },
];
function configuredKeys(env, envText) {
    const out = new Set();
    for (const [k, v] of Object.entries(env))
        if (v)
            out.add(k);
    for (const line of envText.split(/\r?\n/)) {
        const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*["']?[^"'\s#]/.exec(line);
        if (m)
            out.add(m[1]);
    }
    return out;
}
function backendsLine(keys, installed, archived) {
    const parts = [];
    for (const f of FEATURES) {
        if (!f.keys.some((k) => keys.has(k)))
            continue;
        if (installed.includes(f.skill))
            parts.push(`${f.skill}: ${f.use}`);
        else if (archived.includes(f.skill))
            parts.push(`${f.skill} (archived, /archive restore ${f.skill}): ${f.use}`);
    }
    return parts.length ? `Kit backends configured here; prefer them when the task fits. ${parts.join('; ')}.` : '';
}
function read(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    }
    catch {
        return '';
    }
}
function main() {
    const root = path.resolve(__dirname, '..', '..', '..');
    let manifest = {};
    try {
        manifest = JSON.parse(read(path.join(root, '.ai-dev-kit.json')));
    }
    catch {
        return;
    }
    const home = process.env.AI_DEV_KIT_HOME || os.homedir();
    const keys = configuredKeys(process.env, read(path.join(home, '.ai-dev-kit', '.env')));
    const line = backendsLine(keys, Object.keys(manifest.skills ?? {}), Object.keys(manifest.archived ?? {}));
    if (!process.argv.includes('--antigravity')) {
        if (line)
            console.log(line);
        return;
    }
    console.log(JSON.stringify(line ? { injectSteps: [{ systemMessage: { systemMessage: line } }] } : {}));
}
if (require.main === module)
    main();
