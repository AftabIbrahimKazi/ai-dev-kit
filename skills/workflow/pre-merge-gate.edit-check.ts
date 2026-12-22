#!/usr/bin/env node
// Mechanical per-file checks for the pre-merge-gate skill; also run by the edit-check mod after each edit.
// Prints only problems (nothing when clean), one line each: path:line  rule  message. Exit 1 on findings.
//
//   node edit-check.js <file...> [--cwd D] [--json]
//
// Checks, in order: syntax (js/mjs/cjs, json, php, py), the project's ESLint / Stylelint when installed with a
// config, tsc when enabled, and the coding-standards rules when the project has them. The rules come from the
// code-audit engine (the "edit" profile) when it is installed next to this skill; without it a frozen copy of the
// same seven rules below runs. tests/code-audit.test.js asserts the two agree. Project-wide audits: code-audit.
// Config (optional): <cwd>/.claude/edit-check.json
//   { "standards": "auto|on|off", "tsc": false, "eslint": true, "stylelint": true, "ignore": ["glob"...], "styleBlocks": "count|forbid" }
import childProcess = require('node:child_process');
import fs = require('node:fs');
import path = require('node:path');

// Where the project's standards are: inside the coding-standards skill (<skill-root>/coding-standards/), or the older project-level folder.
function stdDir(cwd: string): string {
  for (const r of ['.claude/skills', '.opencode/skills', '.agents/skills']) {
    const d = r + '/coding-standards';
    if (fs.existsSync(path.join(cwd, d, 'index.md')) || fs.existsSync(path.join(cwd, d, 'company', 'INDEX.md'))) return d;
  }
  return 'coding-standards';
}

const { spawnSync } = childProcess;

const MAX_LINES = 15;
const CSS_EXT = /\.(css|scss|sass|less|pcss)$/i;
const MARKUP_EXT = /\.(html?|php|vue|svelte|astro|jsx|tsx|twig)$/i;
const TOKEN_FILE = /(token|variable|theme|palette|colou?rs?)/i;
const EMAIL_FILE = /e-?mail|mailer|newsletter/i;

const norm = (p: string): string => p.split(path.sep).join('/');
const run = (cmd: string, args: string[], cwd: string, timeout = 25000) => spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, maxBuffer: 32 * 1024 * 1024 });
const which = (bin: string): boolean => { const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], { encoding: 'utf8' }); return r.status === 0; };

// scope "changed": standards findings only on lines changed since HEAD (no clean-up of old code). strict: the hook tells the model
// every finding must be fixed before going on, and the pre-commit check blocks a commit that adds one. ui: force the ui-* rules on or off.
export interface EditCheckConfig { standards?: 'auto' | 'on' | 'off'; tsc?: boolean; eslint?: boolean; stylelint?: boolean; ignore?: string[]; styleBlocks?: string; ui?: boolean; scope?: 'file' | 'changed'; strict?: boolean }

export function loadConfig(cwd: string): EditCheckConfig {
  try { return JSON.parse(fs.readFileSync(path.join(cwd, '.claude', 'edit-check.json'), 'utf8')); } catch { return {}; }
}
function globRe(g: string): RegExp {
  const s = norm(g).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0001').replace(/\*\*/g, '\u0002').replace(/\*/g, '[^/]*').replace(/\u0001/g, '(?:.*/)?').replace(/\u0002/g, '.*');
  return new RegExp('(^|/)' + s + '$');
}
const lineOf = (text: string, idx: number): number => text.slice(0, idx).split('\n').length;
const blank = (m: string): string => m.replace(/[^\n]/g, ' '); // keep newlines so line numbers survive

export interface Finding { file: string; line: number; rule: string; msg: string }

interface AuditEngine { checkText(rel: string, text: string, cfg: EditCheckConfig, profile: string): Finding[]; changedLines?(cwd: string, rel: string): Set<number> | null; projectConfig?(cwd: string, base?: object): object }

// The code-audit engine: installed as a sibling skill folder, or beside this file in the kit repo.
let auditEngine: AuditEngine | null | undefined;
function engine(): AuditEngine | null {
  if (auditEngine !== undefined) return auditEngine;
  auditEngine = null;
  for (const p of [path.join(__dirname, '..', 'code-audit', 'audit.js'), path.join(__dirname, 'code-audit.audit.js'), path.join(__dirname, '..', 'standards', 'code-audit.audit.js')]) {
    try { if (fs.existsSync(p)) { auditEngine = require(p); break; } } catch { /* a broken engine falls back to the frozen pack */ }
  }
  return auditEngine ?? null;
}

function media(rel: string, text: string): Finding[] {
  const file = [path.join(__dirname, 'media.js'), path.join(__dirname, 'pre-merge-gate.media.js')].find((p) => fs.existsSync(p));
  return file ? require(file).mediaChecks(rel, text) : [];
}

// ---- standards pack (frozen fallback: the engine's "edit" profile is the maintained copy) ----
export function standards(rel: string, text: string): Finding[] {
  const out: Finding[] = [];
  const add = (line: number, rule: string, msg: string): void => { out.push({ file: rel, line, rule, msg }); };
  if (CSS_EXT.test(rel)) {
    let css = text.replace(/\/\*[\s\S]*?\*\//g, blank);
    if (/\.(scss|sass|less)$/i.test(rel)) css = css.replace(/(^|[^:])(\/\/[^\n]*)/g, (m, p, c) => p + blank(c)); // line comments, not url(http://...)
    css.split('\n').forEach((l, i) => {
      if (/!\s*important\b/i.test(l)) add(i + 1, 'css-14', '!important is banned');
      if (/\bfont-weight\s*:\s*(bold|bolder|lighter|normal|semi-?bold|medium|light)\b/i.test(l)) add(i + 1, 'css-04', 'font-weight must be numeric');
      // custom-property definitions (--x: #fff) are how tokens are declared, so they are not flagged here
      const noUrl = l.replace(/url\([^)]*\)/gi, '').replace(/--[\w-]+\s*:[^;}]*/g, '');
      if (!TOKEN_FILE.test(path.basename(rel)) && /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch)\s*\(/i.test(noUrl)) add(i + 1, 'css-10', 'hardcoded colour, use a token');
    });
    if (TOKEN_FILE.test(path.basename(rel))) {
      const seen = new Map<string, string>();
      for (const m of css.matchAll(/\}|(--[\w-]+)\s*:\s*([^;}]+)/g)) {
        if (m[0] === '}') { seen.clear(); continue; }
        const v = m[2].trim().replace(/\s+/g, ' ').toLowerCase();
        if (!/^(#[0-9a-f]{3,8}|(rgba?|hsla?|hwb|oklch|oklab)\()/.test(v)) continue; // colours only: equal lengths are often different roles
        const first = seen.get(v);
        if (first && first !== m[1]) add(lineOf(text, m.index!), 'css-15', `${m[1]} duplicates ${first}, reuse it`);
        else if (!first) seen.set(v, m[1]);
      }
    }
  }
  if (MARKUP_EXT.test(rel)) {
    for (const m of text.matchAll(/<img\b[^>]*>/gis)) {
      if (!/\balt\s*=/i.test(m[0]) && !/\{\s*\.\.\./.test(m[0])) add(lineOf(text, m.index!), 'h-04', '<img> has no alt attribute');
    }
    for (const m of text.matchAll(/\sstyle\s*=/gi)) add(lineOf(text, m.index!), 'h-02', 'inline style');
    for (const m of text.matchAll(/\s(align|valign|bgcolor)\s*=/gi)) add(lineOf(text, m.index!), 'h-05', `presentational attribute ${m[1].toLowerCase()}`);
    if (!EMAIL_FILE.test(rel)) for (const m of text.matchAll(/<(br|strong|small)\b/gi)) add(lineOf(text, m.index!), 'h-10', `<${m[1].toLowerCase()}> is banned in UI markup`);
  }
  return out;
}

// ---- syntax and project linters ----
function syntax(rel: string, abs: string, text: string, cwd: string): Finding[] {
  const ext = path.extname(rel).toLowerCase();
  const fail = (msg: string, line = 1): Finding[] => [{ file: rel, line, rule: 'syntax', msg }];
  if (['.js', '.mjs', '.cjs'].includes(ext)) {
    const r = run(process.execPath, ['--check', abs], cwd, 15000);
    if (r.status !== 0) {
      const l = (r.stderr || '').split('\n').find((x) => /SyntaxError/.test(x)) || 'syntax error';
      const n = /:(\d+)\s*$/m.exec((r.stderr || '').split('\n')[0] || '');
      return fail(l.trim(), n ? Number(n[1]) : 1);
    }
  } else if (ext === '.json') {
    try { JSON.parse(text); } catch (e) { return fail('invalid JSON: ' + (e as Error).message); }
  } else if (ext === '.php' && which('php')) {
    const r = run('php', ['-l', abs], cwd, 15000);
    if (r.status !== 0) {
      const o = (r.stdout + r.stderr).split('\n').find((x) => /error/i.test(x)) || 'php syntax error';
      const n = /on line (\d+)/.exec(o);
      return fail(o.replace(/^PHP /, '').replace(/ in .* on line \d+/, '').trim(), n ? Number(n[1]) : 1);
    }
  } else if (ext === '.py' && which('python')) {
    const r = run('python', ['-m', 'py_compile', abs], cwd, 15000);
    if (r.status !== 0) return fail(((r.stderr || '').trim().split('\n').pop() || 'python syntax error'));
  }
  return [];
}

function hasAny(cwd: string, names: string[]): boolean { return names.some((n) => fs.existsSync(path.join(cwd, n))); }
function binPath(cwd: string, candidates: string[]): string | undefined { return candidates.map((c) => path.join(cwd, c)).find((p) => fs.existsSync(p)); }

interface EslintMessage { line?: number; ruleId?: string; message: string }
interface EslintFileResult { messages: EslintMessage[] }

function eslint(rel: string, abs: string, cwd: string): Finding[] {
  if (!/\.(js|jsx|ts|tsx|mjs|cjs|vue)$/i.test(rel)) return [];
  const cfg = hasAny(cwd, ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.ts', '.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.json', '.eslintrc.yml', '.eslintrc.yaml']);
  const bin = binPath(cwd, ['node_modules/eslint/bin/eslint.js']);
  if (!cfg || !bin) return [];
  const r = run(process.execPath, [bin, '-f', 'json', '--no-warn-ignored', abs], cwd);
  try {
    const parsed: EslintFileResult[] = JSON.parse(r.stdout);
    return parsed.flatMap((f) => f.messages.map((m) => ({ file: rel, line: m.line || 1, rule: 'eslint:' + (m.ruleId || 'parse'), msg: m.message })));
  } catch { return []; }
}

interface StylelintWarning { line?: number; rule: string; text: string }
interface StylelintFileResult { warnings: StylelintWarning[] }

function stylelint(rel: string, abs: string, cwd: string): Finding[] {
  if (!CSS_EXT.test(rel)) return [];
  const cfg = hasAny(cwd, ['stylelint.config.js', 'stylelint.config.cjs', 'stylelint.config.mjs', '.stylelintrc', '.stylelintrc.json', '.stylelintrc.js', '.stylelintrc.cjs', '.stylelintrc.yml']);
  const bin = binPath(cwd, ['node_modules/stylelint/bin/stylelint.mjs', 'node_modules/stylelint/bin/stylelint.js']);
  if (!cfg || !bin) return [];
  const r = run(process.execPath, [bin, '-f', 'json', abs], cwd);
  try {
    const j: StylelintFileResult[] = JSON.parse(r.stdout || r.stderr);
    return j.flatMap((f) => f.warnings.map((w) => ({ file: rel, line: w.line || 1, rule: 'stylelint:' + w.rule, msg: w.text.replace(/\s*\(.*\)\s*$/, '') })));
  } catch { return []; }
}

function tsc(rel: string, cwd: string): Finding[] {
  if (!/\.(ts|tsx)$/i.test(rel) || !fs.existsSync(path.join(cwd, 'tsconfig.json'))) return [];
  const bin = binPath(cwd, ['node_modules/typescript/bin/tsc']);
  if (!bin) return [];
  const r = run(process.execPath, [bin, '--noEmit', '--pretty', 'false', '-p', 'tsconfig.json'], cwd, 60000);
  const out: Finding[] = [];
  for (const l of (r.stdout || '').split('\n')) {
    const m = /^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/.exec(l.trim());
    if (m && norm(path.resolve(cwd, m[1])) === norm(path.resolve(cwd, rel))) out.push({ file: rel, line: Number(m[2]), rule: m[3], msg: m[4] });
  }
  return out;
}

export function checkFile(file: string, cwd: string, cfg: EditCheckConfig): Finding[] {
  const abs = path.resolve(cwd, file);
  const rel = norm(path.relative(cwd, abs));
  if (rel.startsWith('..') || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) return [];
  if (/(^|\/)(node_modules|\.git|dist|build|\.next|vendor|project-context)\//.test(rel)) return [];
  if ((cfg.ignore || []).some((g) => globRe(g).test(rel))) return [];
  let text: string;
  try { text = fs.readFileSync(abs, 'utf8'); } catch { return []; }
  if (text.length > 2 * 1024 * 1024) return [];
  const out = syntax(rel, abs, text, cwd);
  if (!out.length) {
    if (cfg.eslint !== false) out.push(...eslint(rel, abs, cwd));
    if (cfg.stylelint !== false) out.push(...stylelint(rel, abs, cwd));
    if (cfg.tsc === true) out.push(...tsc(rel, cwd));
  }
  const std = cfg.standards || 'auto';
  if (std === 'on' || (std === 'auto' && fs.existsSync(path.join(cwd, stdDir(cwd))))) {
    const eng = engine();
    // The engine's project config adds the stored signature, the names the dependencies bring, banned imports and strict mode.
    const pc = eng && eng.projectConfig ? eng.projectConfig(cwd, {}) : {};
    const withUi = { ...pc, ...cfg, ui: cfg.ui ?? (pc as { ui?: boolean }).ui ?? fs.existsSync(path.join(cwd, stdDir(cwd), 'ui-standards.md')) };
    let found = eng ? eng.checkText(rel, text, withUi, 'edit') : [...standards(rel, text), ...media(rel, text)];
    if (cfg.scope === 'changed' && eng && eng.changedLines) {
      const lines = eng.changedLines(cwd, rel);
      if (lines) found = found.filter((x) => lines.has(x.line));
    }
    out.push(...found);
  }
  return out;
}

function main(): void {
  const a = process.argv.slice(2);
  let cwd = process.cwd();
  let json = false;
  const files: string[] = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--cwd') cwd = path.resolve(a[++i]);
    else if (a[i] === '--json') json = true;
    else files.push(a[i]);
  }
  const cfg = loadConfig(cwd);
  const findings = files.flatMap((f) => checkFile(f, cwd, cfg));
  if (json) console.log(JSON.stringify(findings, null, 2));
  else if (findings.length) {
    const lines = cfg.strict ? ['STRICT: fix every finding below before going on; each is a hard rule. A deliberate exception needs a DEVIATION: <rule-id> reason comment (accessibility and security rules cannot be waived).'] : [];
    lines.push(...findings.slice(0, MAX_LINES).map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.msg}`));
    if (findings.length > MAX_LINES) lines.push(`(+${findings.length - MAX_LINES} more)`);
    console.log(lines.join('\n'));
  }
  process.exitCode = findings.length ? 1 : 0;
}

if (require.main === module) main();
