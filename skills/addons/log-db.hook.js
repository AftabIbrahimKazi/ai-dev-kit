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
exports.outputOf = outputOf;
exports.reply = reply;
const fs = __importStar(require("node:fs"));
const AUTO_LINES = 150;
const AUTO_CHARS = 8000;
function outputOf(value) {
    if (typeof value === 'string')
        return value;
    if (!value || typeof value !== 'object')
        return '';
    const v = value;
    return ['output', 'stdout', 'stderr'].map((k) => (typeof v[k] === 'string' ? v[k] : '')).filter(Boolean).join('\n');
}
function reply(tool, input) {
    const antigravity = tool === 'antigravity';
    if (antigravity && input?.toolCall?.name !== 'run_command')
        return {};
    if (!antigravity && !/^bash$/i.test(String(input?.tool_name ?? '')))
        return {};
    const command = String((antigravity ? input.toolCall.args?.CommandLine : input.tool_input?.command) ?? '');
    const text = outputOf(antigravity ? input.result : input.tool_response);
    if (/log-db[\\/]/.test(command) || (text.length <= AUTO_CHARS && text.split('\n').length <= AUTO_LINES))
        return {};
    if (input.cwd) {
        try {
            process.chdir(input.cwd);
        }
        catch {
            return {};
        }
    }
    const digest = require('./cli.js').capture(command, text);
    if (antigravity)
        return { overwriteResult: digest };
    if (tool === 'codex')
        return { decision: 'block', reason: digest, systemMessage: digest.split('\n')[0] };
    return { output: digest };
}
if (require.main === module) {
    try {
        console.log(JSON.stringify(reply(process.argv[2] ?? '', JSON.parse(fs.readFileSync(0, 'utf8')))));
    }
    catch {
        console.log('{}');
    }
}
