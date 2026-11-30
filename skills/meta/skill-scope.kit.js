#!/usr/bin/env node
"use strict";
// The /kit cheat sheet as code: which kit command fits a situation. With words it prints the single best command and one
// line on how to use it; with none it prints the whole table. Plain Node, no network, reads nothing.
//
//   node kit.js [situation words...]   best command for the situation, or the table when none is given
//   node kit.js --list                 the short situation table (markdown)
//   node kit.js                        writes the detailed table (command | variants | what each does | purpose) as an HTML page and
//                                      prints one clickable link; --open also opens it; --text prints it as aligned columns instead
//   node kit.js role <name>            the same table cut down to the commands that matter for that job role (plus the session commands); no name lists the roles
//
// Scoring: each keyword that appears in the situation (whole word, plural s/es allowed, or a phrase) adds its length, so a
// specific phrase beats a loose word. A tie keeps the table order. No match prints the table and says so.
// Exit codes: 0 done, 2 bad usage.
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
exports.SKILL_COMMANDS = exports.SESSION_COMMANDS = exports.CATALOG = exports.ROWS = void 0;
exports.score = score;
exports.best = best;
exports.table = table;
exports.installed = installed;
exports.textTable = textTable;
exports.htmlPage = htmlPage;
exports.openFile = openFile;
exports.linkLine = linkLine;
exports.projectRoot = projectRoot;
exports.writePage = writePage;
exports.roleCommands = roleCommands;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const os = __importStar(require("node:os"));
const node_child_process_1 = require("node:child_process");
const node_url_1 = require("node:url");
exports.ROWS = [
    { situation: 'Health check of the whole project', use: '`/audit` (optional: `--standard css,html`, a path)', keys: ['audit', 'health check', 'standards', 'lint the project', 'violations', 'code quality'] },
    { situation: 'About to commit', use: '`/commit-check` (optional: `--message "feat: x"`)', keys: ['commit', 'before commit', 'staged', 'stage', 'ready to commit', 'secrets in'] },
    { situation: 'Keep files out of the Changes tree', use: '`/untrack hide <paths>` (`show` to undo, `list` to see)', keys: ['untrack', 'stop tracking', 'hide files', 'changes tree', 'gitignore a tracked', 'hide from git'] },
    { situation: 'Session feels expensive', use: 'Claude Code\'s own `/usage` and `/context`; for a noisy command output, `session-budget/compact.js`', keys: ['expensive', 'budget', 'tokens', 'cost', 'spend', 'usage'] },
    { situation: 'Something fails, cause unknown', use: '`/debug-protocol <what happened>`', keys: ['fails', 'failing', 'broken', 'bug', 'crash', 'error', 'not working', 'cause unknown', 'debug'] },
    { situation: 'Big or many-file task', use: '`/plan-first <task>`', keys: ['big task', 'many files', 'refactor', 'migrate', 'migration', 'rewrite', 'plan first', 'large change'] },
    { situation: 'How long is this going to take', use: '`/eta`', keys: ['how long', 'eta', 'estimate', 'time left', 'duration'] },
    { situation: 'Vague request', use: '`/intent-capture <request>`', keys: ['vague', 'make it better', 'improve', 'not sure what', 'unclear request', 'polish'] },
    { situation: 'Start a session', use: '`/pickup`', keys: ['start a session', 'resume', 'pick up', 'pickup', 'continue where', 'new session', 'last session'] },
    { situation: 'End a session', use: '`/wrap-up` (optional: the next task)', keys: ['end a session', 'wrap up', 'wrap-up', 'handover', 'finish the session', 'done for today', 'hand over'] },
    { situation: 'Memory notes may be out of date', use: '`/audit stale`', keys: ['stale', 'out of date notes', 'memory notes', 'prune memory', 'old notes', 'outdated memory'] },
    { situation: 'Check or install git hooks', use: '`/githooks`', keys: ['git hooks', 'githooks', 'pre-commit hook', 'install hooks'] },
    { situation: 'Merge or rebase stopped with conflicts', use: '`/resolve-conflicts` (optional: `ours`, `theirs`, `step`, `--role backend`)', keys: ['conflict', 'conflicts', 'merge stopped', 'rebase stopped', 'cherry-pick', 'rebase', 'merge'] },
    { situation: 'Does this page work at every screen size', use: '`/responsive-check` (optional: `--range 600-900`, `--width 375`, `--detect`)', keys: ['responsive', 'screen size', 'breakpoint', 'viewport', 'mobile layout', 'every width', 'phone layout'] },
    { situation: 'A skill seems missing, or one is not needed', use: '`/archive restore <name>`, `/archive <name>` (no name lists what is archived)', keys: ['skill missing', 'archived', 'unarchive', 'archive a skill', 'skill not loaded', 'restore a skill'] },
    { situation: 'Queue the next task and load only its skills, without starting', use: '`/next tsk-note <task>`', keys: ['queue', 'next task', 'note the task', 'tsk-note', 'later task'] },
    { situation: 'Same, and start it now', use: '`/next tsk-start <task>`', keys: ['start it now', 'tsk-start', 'begin the task', 'start the next task'] },
    { situation: 'Find hidden state (many boolean flags, scattered open/closed toggles) in UI code', use: '`/audit state [file|folder]` (default: the changed files)', keys: ['state', 'boolean', 'flags', 'isloading', 'state machine', 'impossible state'] },
    { situation: 'Find legacy web patterns (jQuery modals, XHR, old layout tricks) and what replaces them', use: '`/audit modern [folder]` (opt-in `modern-web` add-on; needs Node 22 and network the first time)', keys: ['modernize', 'legacy', 'jquery', 'outdated', 'native', 'modern web'] },
    { situation: 'Get a short answer about one public web page without Claude reading the whole page', use: '`node <skill-root>/web-digest/cli.js <url> <question>` (opt-in `web-digest` add-on; needs Obscura and the free router; the `web-digest` mod does it for WebFetch)', keys: ['webfetch', 'web page', 'fetch a page', 'read this url', 'digest'] },
    { situation: 'Search the web for a quick fact and get titles, links and short snippets without Claude\'s own search pass', use: '`node <skill-root>/web-search/cli.js <query>` (opt-in `web-search` add-on; needs the free router and UNIFIED_API_KEY; the `web-search` mod does it for WebSearch)', keys: ['websearch', 'web search', 'search the web', 'look up online'] },
    { situation: "Run a finished plan's coding tasks on a free GPU instead of spending Claude tokens", use: '`/kaggle plan|run <plan.md>` (opt-in `kaggle` add-on; needs the Kaggle CLI and a token)', keys: ['kaggle', 'gpu', 'offload', 'execute plan', 'free gpu'] },
    { situation: 'Have a plan reviewed by fresh reviewers with no conversation context', use: '`/audit plan prepare <plan.md>` (Claude subagents) or `/audit plan local <plan.md>` (local or Gemini model)', keys: ['goldfish', 'review plan', 'plan review', 'fresh reviewer', 'critique plan'] },
    { situation: 'Copy one section into several pages with different text or images', use: '`/dupe --from <file> --block <name> --to a.html,b.html --slots slots.json` (optional: `--dry-run`)', keys: ['duplicate', 'dupe', 'copy section', 'same section', 'copy block', 'reuse block'] },
    { situation: 'Bump a package version and its changelog entry', use: '`/version-bump <major|feature|patch|alpha|beta|rc|release>` (optional: a scope path, `--dry-run`)', keys: ['version', 'bump', 'release', 'changelog', 'semver'] },
    { situation: 'Images, video or fonts are too heavy', use: '`/optimize-assets` (optional: `convert src/img --to webp,avif`, `precompress dist`)', keys: ['images', 'image size', 'video', 'fonts', 'too heavy', 'compress', 'webp', 'avif', 'assets', 'optimize'] },
    { situation: 'Is the site heavy or slow to load', use: '`/perf` (optional: `--dist build`)', keys: ['slow', 'perf', 'performance', 'page weight', 'load time', 'bundle', 'lighthouse', 'heavy site', 'vitals'] },
    { situation: 'Set up Playwright end-to-end tests', use: '`/e2e status`, then `/e2e init` (optional: `--port 3100`, `--dry-run`)', keys: ['playwright', 'e2e', 'end-to-end', 'end to end', 'browser tests'] },
    { situation: 'Start a security audit with a map of the code', use: '`/audit security`', keys: ['security', 'recon', 'attack surface', 'vulnerabilities', 'pentest', 'owasp', 'security audit'] },
    { situation: 'A project with requirement docs, brand notes or Figma', use: '`/ctx init`, then `/figma <export folder>` (opt-in add-on)', keys: ['figma', 'requirements', 'brand notes', 'design docs', 'project context', 'project-context'] },
    { situation: 'Turn an exported Figma SVG into HTML and CSS that matches it pixel for pixel', use: '`/figma <file|folder> [code|code|kit|kit]`', keys: ['svg to html', 'svg to code', 'figma to code', 'figma to html', 'pixel perfect', 'pixel match', 'pixel diff', 'convert the design', 'design to code', 'export to html'] },
    { situation: 'A diagram of the stack or folder structure, for a README or site', use: '`/diagram detect` (or `--structure`), then `/diagram build <spec>` (opt-in `diagram` add-on)', keys: ['diagram', 'architecture', 'folder structure', 'stack picture', 'draw the stack'] },
    { situation: 'Change how answers are shaped', use: '`/format table|bullets|oneline|bool` (`/format reset` for the default)', keys: ['format', 'answer shape', 'as a table', 'bullets', 'one line', 'shorter answers'] },
    { situation: 'Will the local models and media add-ons run on this machine', use: '`node <skill-root>/skill-scope/device.js` (optional: `--preset lite|standard|full`, `--json`); read-only, downloads nothing', keys: ['device', 'my machine', 'hardware', 'gpu check', 'ram', 'disk space', 'what can i install', 'preset', 'first run'] },
    { situation: "See only the commands that matter for one job role (frontend, backend, seo, devops, qa...)", use: '`/kit role <name>` (no name lists the roles); `/role <name>` loads the role\'s skills and standards', keys: ['role', 'job role', 'only the skills for', 'load only', 'frontend dev', 'backend dev'] },
    { situation: 'Set up or update a project', use: 'run `install-kit` from the ai-dev-kit repo; it removes its own copy from a project once setup verifies clean', keys: ['install', 'set up the kit', 'setup', 'update the kit', 'install-kit', 'new project'] },
    { situation: 'Subscription limit or the free router quota ran out — switch runners', use: '`/api-mode free` or `/api-mode claude` (applies next session; needs `UNIFIED_API_KEY` in `~/.ai-dev-kit/.env` for free)', keys: ['api mode', 'switch backend', 'free api', 'subscription limit', 'unified api', 'router', 'quota ran out', 'switch runner', 'free mode', 'claude mode'] },
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hit = (text, k) => new RegExp('(?<![a-z0-9])' + esc(k) + (/\s|-/.test(k) ? '' : '(?:e?s)?') + '(?![a-z0-9])', 'i').test(text);
function score(text, row) {
    return row.keys.reduce((n, k) => n + (hit(text, k) ? k.length : 0), 0);
}
function best(text) {
    let top = null;
    let topScore = 0;
    for (const r of exports.ROWS) {
        const s = score(text, r);
        if (s > topScore) {
            top = r;
            topScore = s;
        }
    }
    return top;
}
function table() {
    return ['| Situation | Use |', '|---|---|', ...exports.ROWS.map((r) => `| ${r.situation} | ${r.use} |`)].join('\n');
}
exports.CATALOG = [
    { cmd: '/kit', file: true, purpose: 'Find the command that fits your situation', variants: [['(none)', 'Writes this table as an HTML page and prints one link'], ['<situation words>', 'Prints the single best command for that situation'], ['--text', 'Prints this table as aligned columns in the terminal'], ['--list', 'Prints the short situation table as markdown'], ['role <name>', "Shows only the commands that matter for that job role, plus the session commands; no name lists the roles"]], eg: ['/kit', '/kit the site is slow to load'] },
    { cmd: '/role', file: true, purpose: "Load a job role's skills and standards", variants: [['(none)', 'Lists the roles and their skills'], ['<role>', "Adds that role's skills without archiving the rest (roles: ROLES)"]], eg: ['/role frontend'] },
    { cmd: '/audit', file: true, purpose: 'Audit the project', variants: [['(none)', 'Runs the default audit kind'], ['code [path] [--standard css|html|js|ts|a11y|seo|perf|git]', 'Checks code against the standards'], ['state [path]', 'Finds hidden state (boolean flags, scattered toggles)'], ['modern [folder]', 'Finds legacy web patterns and what replaces them'], ['security', 'Maps the code and starts a security audit'], ['stale', 'Checks memory notes for out-of-date facts'], ['plan prepare|local <plan.md>', 'Has a plan reviewed by fresh reviewers'], ['kind|kind', 'Runs several kinds in parallel']], eg: ['/audit', '/audit code src --standard css,html'] },
    { cmd: '/commit-check', file: true, purpose: 'Mechanical check of staged changes before you commit', variants: [['(none)', 'Checks the staged files (secrets, stray files)'], ['--message "<draft>"', 'Also checks the commit message']], eg: ['/commit-check --message "feat: add login"'] },
    { cmd: '/untrack', file: true, purpose: 'Keep files out of git status and the Changes tree', variants: [['hide <path|folder|glob>...', 'Hides them'], ['show <path>...', 'Brings them back'], ['list', 'Lists what is hidden']], eg: ['/untrack hide dist', '/untrack list'] },
    { cmd: '/eta', file: true, purpose: 'Ask how long the current task will take', variants: [['(none)', 'Reports what is running, the estimate and the next checkpoint']], eg: ['/eta'] },
    { cmd: '/pickup', file: true, purpose: 'Start a session where the last one stopped', variants: [['(none)', 'Reads handover.md and resumes without re-explaining']], eg: ['/pickup'] },
    { cmd: '/wrap-up', file: true, purpose: 'End a session so the next one resumes cold', variants: [['(none)', 'Rewrites handover.md; skills stay as they are'], ['<next task words>', "Same, and sets up the next task's skills"]], eg: ['/wrap-up', '/wrap-up fix the login form'] },
    { cmd: '/githooks', file: true, purpose: "Check the kit's git hooks", variants: [['(none)', 'Shows whether the secrets, files and commit-message hooks are installed']], eg: ['/githooks'] },
    { cmd: '/resolve-conflicts', file: true, purpose: 'Resolve merge or rebase conflicts', variants: [['both|ours|theirs', 'Which side wins by default'], ['all|auto|step', 'Pace: everything, only the safe ones, or one at a time'], ['--role <name>', 'Guardrails for that job role'], ['--out leave|ours|theirs', 'What to do with files left unresolved'], ['--note "..."', 'Adds a note to the result']], eg: ['/resolve-conflicts step', '/resolve-conflicts ours auto'] },
    { cmd: '/responsive-check', file: true, purpose: 'Check that a page works at every screen size', variants: [['<url>', 'Checks the page on the standard width zones'], ['--detect', 'Finds the breakpoints the page actually uses'], ['--range a-b | --width W', 'Checks a custom range or one width'], ['--min N | --max N', 'Narrows the zones checked']], eg: ['/responsive-check http://localhost:3000 --range 600-900'] },
    { cmd: '/archive', file: true, purpose: 'Park skills you do not need so they stop costing tokens', variants: [['(none)', 'Archives every archivable skill'], ['<names>', 'Archives just those skills'], ['restore <names>', 'Brings archived skills back'], ['list', 'Lists what is archived']], eg: ['/archive list', '/archive restore seo'] },
    { cmd: '/next', file: true, purpose: 'Queue or start the next task and load only its skills', variants: [['tsk-note <task>', 'Queues the task without starting it'], ['tsk-start <task>', 'Starts it now']], eg: ['/next tsk-note add dark mode'] },
    { cmd: '/ctx', file: true, purpose: 'Project context folders for requirement docs and findings', variants: [['init', 'Creates the project-context and findings folders'], ['analyze [folder]', 'Reads the project and fills the indexes'], ['status', 'Shows what is indexed'], ['add <folder> <file>', 'Adds a file to a folder'], ['detect', "Detects the project's stack"]], eg: ['/ctx init'] },
    { cmd: '/figma', file: true, purpose: 'Turn exported Figma SVGs into HTML and CSS', variants: [['code', 'Script only, no tokens spent'], ['code|kit', 'Script, then a kit cleanup pass (default)'], ['kit', 'Cleanup pass only'], ['--download-fonts | --fonts DIR', 'Fetch the fonts, or use a fonts folder'], ['--force | --dry-run', 'Overwrite, or show what would happen']], eg: ['/figma design/home.svg code'] },
    { cmd: '/diagram', file: true, purpose: 'A diagram of the stack or folder structure for a README or site', variants: [['detect [--structure]', 'Detects the stack (or the folder structure)'], ['check <spec>', 'Validates a diagram spec'], ['build <spec>', 'Renders the spec'], ['icons <name>...', 'Looks up icons']], eg: ['/diagram detect', '/diagram build diagram.json'] },
    { cmd: '/format', file: true, purpose: 'Change how answers are shaped', variants: [['table|bullets|oneline|bool', 'Answers in that shape'], ['reset', 'Back to the default']], eg: ['/format oneline'] },
    { cmd: '/dupe', file: true, purpose: 'Copy one section into several pages with different text or images', variants: [['--from <file> --block <name>', 'Copies the marked block'], ['--lines a-b', 'Copies a line range instead'], ['--to a.html,b.html --slots slots.json', 'Targets and the per-file values'], ['--dry-run', 'Shows the result without writing']], eg: ['/dupe --from index.html --block hero --to a.html,b.html --slots slots.json --dry-run'] },
    { cmd: '/version-bump', file: true, purpose: 'Bump versions and changelog, or stamp ?v= on link and script tags', variants: [['packages', 'Bumps package versions and the changelog'], ['link|script|all', 'Stamps ?v= versions on tags'], ['major|feature|patch|alpha|beta|rc|release', 'Which part to bump'], ['--added|--changed|--fixed|--removed "text"', 'Changelog line'], ['--auto | --dry-run', 'Pick the level automatically, or preview']], eg: ['/version-bump patch --fixed "login redirect"'] },
    { cmd: '/optimize-assets', file: true, purpose: 'Shrink images, video and fonts (originals untouched)', variants: [['(none)', 'Scans and reports what is heavy'], ['convert <paths> --to webp,avif', 'Converts formats'], ['compress <paths>', 'Compresses into copies'], ['precompress <paths>', 'Writes gzip and brotli copies'], ['tools | refs <assets>', 'Shows installed tools, or where assets are referenced']], eg: ['/optimize-assets convert src/img --to webp,avif'] },
    { cmd: '/perf', file: true, purpose: 'Weigh a build: heavy chunks, images, fonts, blocking scripts', variants: [['(none)', 'Weighs the build output'], ['--dist DIR | --src DIR', 'Where to look'], ['--top N | --json', 'How many rows, or machine-readable output']], eg: ['/perf --dist build'] },
    { cmd: '/e2e', file: true, purpose: 'Playwright end-to-end tests', variants: [['status', 'Shows whether the scaffold exists'], ['init [--port N] [--dry-run] [--force]', 'Creates the scaffold'], ['run [--double-check]', 'Runs the tests through the chosen browser drivers'], ['drivers', 'Lists the drivers']], eg: ['/e2e status', '/e2e init --port 3100'] },
    { cmd: '/test', file: true, purpose: 'Run the tests and get the verdict only', variants: [['(none)', 'Runs the suite'], ['<case words>', 'Runs only matching cases'], ['--model auto|none|local|kaggle|unified|claude[:haiku|sonnet|opus]', 'Which model reads a failure (none = no model)']], eg: ['/test login', '/test --model none'] },
    { cmd: '/kaggle', file: true, purpose: 'Run a finished plan on a free Kaggle GPU', variants: [['setup', 'Checks the CLI and token'], ['plan|run <plan.md>', 'Prepares or runs the plan'], ['fetch | retry | status | stop', 'Manage the running job'], ['usage | review | learn', 'Quota, result review, notes']], eg: ['/kaggle run plan.md'] },
    { cmd: '/api-mode', file: true, purpose: 'Switch between the free router and your subscription', variants: [['(none)', 'Shows the current mode'], ['free | claude', 'Switches (applies next session)'], ['--doctor | --install-escape', 'Diagnose, or install the way back']], eg: ['/api-mode free'] },
    { cmd: '/debug-protocol', purpose: 'Find the cause when something fails', variants: [['<what happened>', 'Steps through evidence before any fix']], eg: ['/debug-protocol checkout returns 500'] },
    { cmd: '/plan-first', purpose: 'Plan a big or many-file task before touching code', variants: [['<task>', 'Writes the plan and waits']], eg: ['/plan-first migrate to the new router'] },
    { cmd: '/intent-capture', purpose: 'Pin down a vague request', variants: [['<request>', 'Asks what you mean before acting']], eg: ['/intent-capture make it better'] },
];
function rolesNote() {
    try {
        const f = ['roles.json', 'skill-scope.roles.json'].map((n) => path.join(__dirname, n)).find((p) => fs.existsSync(p));
        return f ? Object.keys(JSON.parse(fs.readFileSync(f, 'utf8')).roles).join(', ') : 'frontend, backend, seo...';
    }
    catch {
        return 'frontend, backend, seo...';
    }
}
/** Catalog rows for the commands this install has (every row when no commands folder is found, e.g. in the kit repo). */
function installed(cwd = process.cwd(), home = os.homedir()) {
    const dirs = [path.join(cwd, '.claude', 'commands'), path.join(home, '.claude', 'commands')].filter((d) => fs.existsSync(d));
    if (!dirs.some((d) => fs.existsSync(path.join(d, 'kit.md'))))
        return exports.CATALOG; // no kit install here (the repo itself): show everything
    return exports.CATALOG.filter((c) => !c.file || dirs.some((d) => fs.existsSync(path.join(d, c.cmd.slice(1) + '.md'))));
}
const fill = (c) => ({ ...c, variants: c.variants.map(([v, d]) => [v, d.replace('ROLES', rolesNote())]) });
function wrap(text, width) {
    const out = [];
    let line = '';
    const words = text.split(/\s+/).flatMap((w) => (w.length > width ? w.match(new RegExp('.{1,' + width + '}', 'g')) ?? [w] : [w]));
    for (const w of words) {
        if (line && (line + ' ' + w).length > width) {
            out.push(line);
            line = w;
        }
        else
            line = line ? line + ' ' + w : w;
    }
    if (line)
        out.push(line);
    return out.length ? out : [''];
}
/** The catalog as aligned terminal columns: command | variants | what each variant does | purpose (+ examples). */
function textTable(cmds, total = 140) {
    const wc = Math.max(...cmds.map((c) => c.cmd.length)), wv = 30, wd = Math.max(24, Math.floor((total - wc - wv - 9) * 0.55)), wp = Math.max(20, total - wc - wv - wd - 9);
    const head = [['command', wc], ['variants', wv], ['what each variant does', wd], ['purpose', wp]];
    const sep = '-'.repeat(wc) + '-+-' + '-'.repeat(wv) + '-+-' + '-'.repeat(wd) + '-+-' + '-'.repeat(wp);
    const lines = [head.map(([t, w]) => t.padEnd(w)).join(' | '), sep];
    for (const c of cmds.map(fill)) {
        const side = [...wrap(c.purpose, wp), ...c.eg.flatMap((e) => wrap('e.g. ' + e, wp))];
        const rows = [];
        for (const [v, d] of c.variants) {
            const a = wrap(v, wv), b = wrap(d, wd);
            for (let i = 0; i < Math.max(a.length, b.length); i++)
                rows.push([a[i] ?? '', b[i] ?? '']);
        }
        for (let i = 0; i < Math.max(rows.length, side.length); i++) {
            const r = rows[i] ?? ['', ''];
            lines.push([(i === 0 ? c.cmd : '').padEnd(wc), r[0].padEnd(wv), r[1].padEnd(wd), (side[i] ?? '').padEnd(wp)].join(' | ').trimEnd());
        }
        lines.push(sep);
    }
    return lines.join('\n');
}
const esc2 = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
/** The catalog as one self-contained HTML page (no network, filter box, light and dark). */
function htmlPage(cmds, title = 'ai-dev-kit commands') {
    const body = cmds.map(fill).map((c) => c.variants.map(([v, d], i) => `<tr data-k="${esc2((c.cmd + ' ' + v + ' ' + d + ' ' + c.purpose).toLowerCase())}">${i === 0 ? `<th rowspan="${c.variants.length}" scope="rowgroup"><code>${esc2(c.cmd)}</code></th>` : ''}<td><code>${esc2(v)}</code></td><td>${esc2(d)}</td>${i === 0 ? `<td rowspan="${c.variants.length}">${esc2(c.purpose)}<div class="eg">${c.eg.map((e) => `<code>${esc2(e)}</code>`).join('')}</div></td>` : ''}</tr>`).join('')).join('\n');
    return `<!doctype html><html lang="en">${MARK}<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc2(title)}</title><style>
:root{color-scheme:light dark;--bg:#fafafa;--fg:#1c1c1e;--mut:#6b6b70;--line:#d9d9de;--acc:#0a66d6;--code:#eef1f6}
@media(prefers-color-scheme:dark){:root{--bg:#161618;--fg:#ececf0;--mut:#9a9aa2;--line:#323238;--acc:#6aa8ff;--code:#222228}}
body{margin:0;padding:24px;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
h1{font-size:20px;margin:0 0 4px}p{color:var(--mut);margin:0 0 16px}input{width:100%;max-width:420px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);font:inherit;margin-bottom:16px}
table{border-collapse:collapse;width:100%}th,td{border-top:1px solid var(--line);padding:8px 12px;vertical-align:top;text-align:left}thead th{position:sticky;top:0;background:var(--bg);color:var(--mut);font-size:12px;text-transform:uppercase;letter-spacing:.05em}
code{background:var(--code);padding:1px 6px;border-radius:5px;font:13px ui-monospace,Consolas,monospace;white-space:pre-wrap}tbody th code{color:var(--acc);font-weight:600}.eg{margin-top:6px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}tr.hide{display:none}
</style></head><body><h1>${esc2(title)}</h1><p>${cmds.length} commands in this install. Type to filter. Generated by <code>kit.js</code>, no model involved.</p>
<input id="q" type="search" placeholder="Filter, e.g. commit, images, resume" autofocus>
<table><thead><tr><th>command</th><th>variants</th><th>what each variant does</th><th>purpose</th></tr></thead><tbody>
${body}
</tbody></table><script>var q=document.getElementById('q'),rows=[].slice.call(document.querySelectorAll('tbody tr'));q.oninput=function(){var s=q.value.toLowerCase().trim();rows.forEach(function(r){r.classList.toggle('hide',!!s&&r.dataset.k.indexOf(s)<0)})}</script></body></html>`;
}
function openFile(file) {
    if (process.env.AI_DEV_KIT_NO_OPEN)
        return; // tests and headless runs
    const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', file]] : process.platform === 'darwin' ? ['open', [file]] : ['xdg-open', [file]];
    try {
        (0, node_child_process_1.spawn)(cmd, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref();
    }
    catch { /* the link still works */ }
}
/** One line: a clickable link. On a terminal it is an OSC 8 link in blue; piped (a slash command) it is a markdown link. */
function linkLine(file, label, tty) {
    const url = (0, node_url_1.pathToFileURL)(file).href;
    return tty ? `\x1b]8;;${url}\x07\x1b[34;4m${label}\x1b[0m\x1b]8;;\x07` : `[${label}](${url})`;
}
// The page goes in the project root, next to the install manifest (else the git root, else the current folder), and is rewritten
// on every /kit. A file of that name the kit did not write is never overwritten: the page then gets a `.ai-dev-kit` suffix.
const MARK = '<!-- ai-dev-kit generated -->';
function projectRoot(from = process.cwd()) {
    for (const marker of ['.ai-dev-kit.json', '.git']) {
        let d = from;
        for (;;) {
            if (fs.existsSync(path.join(d, marker)))
                return d;
            const up = path.dirname(d);
            if (up === d)
                break;
            d = up;
        }
    }
    return from;
}
function writePage(name, html, from = process.cwd()) {
    const root = projectRoot(from);
    let file = path.join(root, name);
    try {
        if (fs.existsSync(file) && !fs.readFileSync(file, 'utf8').includes(MARK))
            file = path.join(root, name.replace(/\.html$/, '.ai-dev-kit.html'));
    }
    catch { /* write anyway */ }
    fs.writeFileSync(file, html);
    try { // keep the generated page out of git status, the way the hook does for .ai-dev-kit/
        const ex = path.join(root, '.git', 'info', 'exclude');
        if (fs.existsSync(path.dirname(ex))) {
            const cur = fs.existsSync(ex) ? fs.readFileSync(ex, 'utf8') : '';
            const add = ['kit*.html'].filter((l) => !cur.split(/\r?\n/).includes(l));
            if (add.length && path.basename(file).startsWith('kit'))
                fs.appendFileSync(ex, (cur && !cur.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n');
        }
    }
    catch { /* the page is written; only the git exclude failed */ }
    return file;
}
// ---- /kit role <name>: the table cut down to one job role ------------------------------------------------------------------
// Commands useful in every session, whatever the role.
exports.SESSION_COMMANDS = ['/kit', '/role', '/archive', '/next', '/pickup', '/wrap-up', '/eta', '/format'];
// A role loads skills; the command that works with a skill is relevant to the role too.
exports.SKILL_COMMANDS = {
    'responsive-check': ['/responsive-check'], 'perf-audit': ['/perf'], 'optimize-assets': ['/optimize-assets'], 'version-bump': ['/version-bump'],
    'pre-commit': ['/commit-check', '/githooks'], 'e2e-scaffold': ['/e2e'], 'diagram': ['/diagram'], 'code-audit': ['/audit'], 'security-audit': ['/audit'],
    'implicit-state-audit': ['/audit'], 'plan-first': ['/plan-first'], 'debug-protocol': ['/debug-protocol'], 'resolve-conflicts': ['/resolve-conflicts'], 'project-context': ['/ctx'],
};
function loadRoles() {
    const f = ['roles.json', 'skill-scope.roles.json'].map((n) => path.join(__dirname, n)).find((p) => fs.existsSync(p));
    return f ? JSON.parse(fs.readFileSync(f, 'utf8')).roles : {};
}
/** Command names that matter for a role: its own, its included roles', those that work with its skills, and the session commands. Null for an unknown role. */
function roleCommands(name, roles = loadRoles()) {
    const r = roles[name.toLowerCase()];
    if (!r)
        return null;
    const set = new Set(exports.SESSION_COMMANDS);
    const add = (def, seen) => {
        for (const c of def.commands ?? [])
            set.add(c);
        for (const s of def.skills ?? [])
            for (const c of exports.SKILL_COMMANDS[s] ?? [])
                set.add(c);
        for (const inc of def.includes ?? [])
            if (!seen.has(inc) && roles[inc]) {
                seen.add(inc);
                add(roles[inc], seen);
            }
    };
    add(r, new Set([name.toLowerCase()]));
    return { label: r.label, commands: set };
}
// `kit.js role` with no name lists the roles (role.js list).
function roleList() {
    const file = path.join(__dirname, fs.existsSync(path.join(__dirname, 'role.js')) ? 'role.js' : 'skill-scope.role.js');
    const r = (0, node_child_process_1.spawnSync)(process.execPath, [file, 'list'], { encoding: 'utf8' });
    if (r.stdout)
        process.stdout.write(r.stdout);
    if (r.stderr)
        process.stderr.write(r.stderr);
    process.exitCode = r.status ?? 1;
}
function main() {
    const a = process.argv.slice(2);
    const known = ['--list', '--text', '--open', '--quiet'];
    if (a.some((x) => x.startsWith('--') && !known.includes(x))) {
        console.error('usage: kit.js [--list] [--text] [--open] [--quiet] [role <name> | situation words...]');
        process.exitCode = 2;
        return;
    }
    const plain = a.filter((x) => !x.startsWith('--'));
    if (plain[0] === 'role') {
        if (plain.length === 1) {
            roleList();
            return;
        }
        const found = roleCommands(plain[1]);
        if (!found) {
            console.error(`error: unknown role "${plain[1]}". Run: kit.js role`);
            process.exitCode = 2;
            return;
        }
        const cmds = installed().filter((c) => found.commands.has(c.cmd));
        const title = `Commands for ${found.label}`;
        if (a.includes('--text')) {
            console.log(`${title}: ${cmds.length} commands\n\n` + textTable(cmds, Math.max(100, Math.min(process.stdout.columns || 140, 200))));
            return;
        }
        const file = writePage(`kit-${plain[1].toLowerCase()}.html`, htmlPage(cmds, title));
        if (a.includes('--open'))
            openFile(file);
        console.log(linkLine(file, `${title}: ${cmds.length} commands, variants and examples`, !!process.stdout.isTTY));
        return;
    }
    const words = plain.join(' ').trim();
    const row = words && !a.includes('--list') ? best(words) : null;
    if (row) {
        console.log(`Best fit: ${row.use}\nFor: ${row.situation}.`);
        return;
    }
    if (!a.includes('--list')) {
        const none = words ? 'No command matched that situation. ' : '';
        const cmds = installed();
        if (a.includes('--text')) {
            console.log((none ? none + 'The full table:\n\n' : '') + textTable(cmds, Math.max(100, Math.min(process.stdout.columns || 140, 200))));
            return;
        }
        const file = writePage('kit.html', htmlPage(cmds));
        if (a.includes('--open'))
            openFile(file);
        if (a.includes('--quiet') && !words)
            return; // the slash command prints nothing into the session: the page is the output
        console.log(none + linkLine(file, `Kit commands: ${cmds.length} commands, variants and examples`, !!process.stdout.isTTY));
        return;
    }
    console.log(table());
    console.log('\nMost checks run without a command (mods and git hooks). Commands are for the moments you choose.');
}
if (require.main === module)
    main();
