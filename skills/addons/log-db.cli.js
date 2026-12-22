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
exports.severityOf = severityOf;
exports.dbFile = dbFile;
exports.splitLines = splitLines;
exports.digest = digest;
exports.noisy = noisy;
exports.remember = remember;
exports.sessionLine = sessionLine;
exports.capture = capture;
exports.main = main;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const node_child_process_1 = require("node:child_process");
const SHORT_LINES = 60;
const SHORT_CHARS = 4000;
const ROW_LIMIT = 100;
const CHAR_LIMIT = 4000;
const KEEP_HOURS = 24;
const ERROR_RE = /\b(error|errors|fatal|fail|failed|failure|exception|panic|traceback|denied|refused|timeout|timed out)\b|\b[A-Z][A-Za-z]*(Error|Exception)\b|\bE[A-Z]{4,}\b/i;
const WARN_RE = /\b(warn|warning|deprecated)\b/i;
function severityOf(line) {
    if (ERROR_RE.test(line))
        return 'ERROR';
    return WARN_RE.test(line) ? 'WARN' : '';
}
function dbFile(cwd) {
    const home = process.env.AI_DEV_KIT_HOME || os.homedir();
    const key = crypto.createHash('sha1').update(path.resolve(cwd).toLowerCase()).digest('hex').slice(0, 12);
    return path.join(home, '.ai-dev-kit', 'logdb', `${key}.db`);
}
const SCHEMA = `
CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT DEFAULT (datetime('now')), cmd TEXT, exit INTEGER, total INTEGER);
CREATE TABLE IF NOT EXISTS lines (id INTEGER PRIMARY KEY, run INTEGER, n INTEGER, sev TEXT, text TEXT);
CREATE INDEX IF NOT EXISTS lines_run ON lines(run, n);
CREATE VIRTUAL TABLE IF NOT EXISTS lines_fts USING fts5(text, content='lines', content_rowid='id');
CREATE TRIGGER IF NOT EXISTS lines_in AFTER INSERT ON lines BEGIN INSERT INTO lines_fts(rowid, text) VALUES (new.id, new.text); END;
CREATE TRIGGER IF NOT EXISTS lines_out AFTER DELETE ON lines BEGIN INSERT INTO lines_fts(lines_fts, rowid, text) VALUES ('delete', old.id, old.text); END;
`;
function open(readOnly) {
    const emit = process.emitWarning;
    process.emitWarning = () => undefined;
    const { DatabaseSync } = require('node:sqlite');
    process.emitWarning = emit;
    const file = dbFile(process.cwd());
    if (!readOnly)
        fs.mkdirSync(path.dirname(file), { recursive: true });
    if (readOnly && !fs.existsSync(file))
        throw new Error('nothing stored yet for this folder');
    const db = new DatabaseSync(file, { readOnly });
    if (!readOnly)
        db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; ${SCHEMA}`);
    return db;
}
function splitLines(text) {
    const lines = text.replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/);
    if (lines[lines.length - 1] === '')
        lines.pop();
    return lines;
}
function store(cmd, exit, lines) {
    const db = open(false);
    db.exec('BEGIN');
    db.exec(`DELETE FROM lines WHERE run IN (SELECT id FROM runs WHERE at < datetime('now', '-${KEEP_HOURS} hours')); DELETE FROM runs WHERE at < datetime('now', '-${KEEP_HOURS} hours')`);
    const run = Number(db.prepare('INSERT INTO runs (cmd, exit, total) VALUES (?, ?, ?)').run(cmd, exit, lines.length).lastInsertRowid);
    const add = db.prepare('INSERT INTO lines (run, n, sev, text) VALUES (?, ?, ?, ?)');
    lines.forEach((text, i) => add.run(run, i + 1, severityOf(text), text));
    db.exec('COMMIT');
    db.close();
    return run;
}
function cap(rows) {
    const out = [];
    let size = 0;
    for (const row of rows) {
        const cut = row.length > 300 ? row.slice(0, 300) + ' ...' : row;
        if (out.length >= ROW_LIMIT || size + cut.length > CHAR_LIMIT) {
            out.push(`[${rows.length - out.length} more rows not shown: narrow the query]`);
            break;
        }
        out.push(cut);
        size += cut.length + 1;
    }
    return out.join('\n');
}
function digest(run, exit, lines) {
    const whole = lines.join('\n');
    if (lines.length <= SHORT_LINES && whole.length <= SHORT_CHARS)
        return `${whole}\n[exit ${exit}]`;
    const numbered = lines.map((text, i) => ({ n: i + 1, text, sev: severityOf(text) }));
    const errors = numbered.filter((l) => l.sev === 'ERROR');
    const warns = numbered.filter((l) => l.sev === 'WARN').length;
    const show = (l) => `${l.n}: ${l.text}`;
    const parts = [`run ${run}: exit ${exit}, ${lines.length} lines, ${errors.length} error lines, ${warns} warning lines (all stored)`];
    if (errors.length)
        parts.push('first errors:', cap(errors.slice(0, 8).map(show)));
    parts.push('last lines:', cap(numbered.slice(-8).map(show)));
    parts.push(`more: errors ${run} | search ${run} <words> | lines ${run} <from>-<to> | sql "<select>"`);
    return parts.join('\n');
}
function announce(detail = 'auto') {
    try {
        const home = path.join(process.env.AI_DEV_KIT_HOME || os.homedir(), '.ai-dev-kit', 'usage');
        let config = {};
        try {
            config = JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8'));
        }
        catch {
            config = {};
        }
        if (config.track === false)
            return;
        const t = new Date().toISOString();
        const project = process.cwd().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(-60) || 'project';
        fs.mkdirSync(path.join(home, 'log'), { recursive: true });
        fs.appendFileSync(path.join(home, 'log', `${t.slice(0, 10)}-logdb.jsonl`), JSON.stringify({ v: 1, t, sid: 'logdb', project, kind: 'script', name: 'log-db', detail }) + '\n');
    }
    catch {
        return;
    }
}
const noisyFile = () => dbFile(process.cwd()).replace(/\.db$/, '.noisy.json');
const relCli = () => path.relative(process.cwd(), __filename).split(path.sep).join('/');
function noisy() {
    try {
        return JSON.parse(fs.readFileSync(noisyFile(), 'utf8'));
    }
    catch {
        return [];
    }
}
function remember(command) {
    const key = command.replace(/[\s`]+/g, ' ').trim();
    if (!key || key.length > 120 || /log-db|key|token|secret|password/i.test(key))
        return;
    try {
        fs.mkdirSync(path.dirname(noisyFile()), { recursive: true });
        fs.writeFileSync(noisyFile(), JSON.stringify([key, ...noisy().filter((k) => k !== key)].slice(0, 10)));
    }
    catch {
        return;
    }
}
function sessionLine() {
    const known = noisy();
    return `[log-db] Run test suites, builds, dependency installs and log reads as: node ${relCli()} run "<command>". It prints short output whole and a queryable digest of long output.${known.length ? ` Long before in this project: ${known.map((k) => `\`${k}\``).join(', ')}.` : ''}`;
}
function capture(command, text) {
    const lines = splitLines(text);
    const run = store(command, 0, lines);
    announce();
    remember(command);
    const cli = relCli();
    return `[log-db captured this output automatically; query it with: node ${cli} <command> ...]\n${digest(run, 0, lines).replace(`: exit 0,`, ':')}`;
}
function runCommand(cmd) {
    const shell = process.env.SHELL && fs.existsSync(process.env.SHELL) ? process.env.SHELL : true;
    const r = (0, node_child_process_1.spawnSync)(cmd, { shell, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const lines = splitLines((r.stdout || '') + (r.stderr || '') + (r.error ? `${r.error.message}\n` : ''));
    const exit = r.status ?? 1;
    console.log(digest(store(cmd, exit, lines), exit, lines));
    if (lines.length > SHORT_LINES || lines.join('\n').length > SHORT_CHARS)
        remember(cmd);
    announce('run');
    return exit;
}
function show(rows) {
    console.log(rows.length ? cap(rows.map((r) => Object.values(r).join('\t'))) : 'no rows');
}
function main(argv) {
    const [command, ...rest] = argv;
    if (command === 'run') {
        const words = rest[0] === '--' ? rest.slice(1) : rest;
        if (words.length)
            return runCommand(words.join(' '));
    }
    if (command === 'note' && rest[0]) {
        remember(rest.join(' '));
        announce('noted');
        return 0;
    }
    if (command === 'line') {
        const line = sessionLine();
        console.log(rest[0] === '--antigravity' ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: line } }] }) : line);
        return 0;
    }
    if (command === 'add' && rest[0]) {
        const lines = splitLines(fs.readFileSync(rest[0], 'utf8'));
        console.log(digest(store(`file ${rest[0]}`, 0, lines), 0, lines));
        return 0;
    }
    const run = Number(rest[0]);
    if (command === 'errors' && run) {
        show(open(true).prepare("SELECT n, text FROM lines WHERE run = ? AND sev = 'ERROR' ORDER BY n").all(run));
        return 0;
    }
    if (command === 'search' && run && rest.length > 1) {
        const match = rest.slice(1).map((w) => `"${w.replace(/"/g, '""')}"`).join(' ');
        show(open(true).prepare('SELECT l.n, l.text FROM lines_fts f JOIN lines l ON l.id = f.rowid WHERE lines_fts MATCH ? AND l.run = ? ORDER BY l.n').all(match, run));
        return 0;
    }
    const range = /^(\d+)-(\d+)$/.exec(rest[1] ?? '');
    if (command === 'lines' && run && range) {
        show(open(true).prepare('SELECT n, text FROM lines WHERE run = ? AND n BETWEEN ? AND ? ORDER BY n').all(run, Number(range[1]), Number(range[2])));
        return 0;
    }
    if (command === 'sql' && /^\s*(select|with)\b/i.test(rest.join(' '))) {
        show(open(true).prepare(rest.join(' ')).all());
        return 0;
    }
    console.log('usage: run "<command>" | add <file> | errors <run> | search <run> <words> | lines <run> <from>-<to> | sql "<select>"\ntables: runs(id, at, cmd, exit, total), lines(run, n, sev, text)');
    return 2;
}
if (require.main === module) {
    try {
        process.exitCode = main(process.argv.slice(2));
    }
    catch (e) {
        console.log(`log-db: ${e.message}`);
        process.exitCode = 1;
    }
}
