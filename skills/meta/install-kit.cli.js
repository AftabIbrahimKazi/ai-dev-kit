#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.__testApi = exports.AI_BACKENDS = exports.STANDARD_ROW_LABELS = exports.ARCHIVABLE_SKILLS = exports.doUnarchive = exports.doArchive = exports.writeManifest = exports.readManifest = void 0;
exports.listCommands = listCommands;
exports.commandAsSkill = commandAsSkill;
exports.tailorCommand = tailorCommand;
exports.syncCommands = syncCommands;
exports.pruneCommands = pruneCommands;
exports.archiveDirName = archiveDirName;
exports.listSkills = listSkills;
exports.setStandardsPrefix = setStandardsPrefix;
exports.standardsDirFor = standardsDirFor;
exports.toInstalledPaths = toInstalledPaths;
exports.extractCoreHooks = extractCoreHooks;
exports.mergeHooks = mergeHooks;
exports.doMergeHooks = doMergeHooks;
exports.hasKitHooks = hasKitHooks;
exports.removeKitHooks = removeKitHooks;
exports.helpHookConfigs = helpHookConfigs;
exports.ensureHelpHook = ensureHelpHook;
exports.variantCtxFor = variantCtxFor;
exports.installOneSkill = installOneSkill;
exports.stripTemplatePreamble = stripTemplatePreamble;
exports.applyContextCode = applyContextCode;
exports.pruneSkillTriggers = pruneSkillTriggers;
exports.removeParallelSessionSection = removeParallelSessionSection;
exports.applyActiveStandards = applyActiveStandards;
exports.dropUnfilledRows = dropUnfilledRows;
exports.installStandards = installStandards;
exports.findExistingProtocols = findExistingProtocols;
exports.parseE2eDriver = parseE2eDriver;
exports.writeE2eDrivers = writeE2eDrivers;
exports.syncExternals = syncExternals;
exports.batchMod = batchMod;
exports.parseAiFlag = parseAiFlag;
exports.writeAiBackends = writeAiBackends;
exports.claudeBin = claudeBin;
exports.excludeKitFromGit = excludeKitFromGit;
exports.ensureUsageMod = ensureUsageMod;
exports.installEditorExtensions = installEditorExtensions;
exports.setupLaya = setupLaya;
exports.writeEnvKey = writeEnvKey;
exports.ensureMod = ensureMod;
exports.skillPairedMod = skillPairedMod;
exports.webDigestMod = webDigestMod;
exports.webSearchMod = webSearchMod;
exports.doMods = doMods;
exports.setWebSearchSift = setWebSearchSift;
exports.setUsageTracking = setUsageTracking;
exports.doProbe = doProbe;
exports.doInstall = doInstall;
exports.parseChangelog = parseChangelog;
exports.whatsNew = whatsNew;
exports.doUpdate = doUpdate;
exports.parseRenameLedger = parseRenameLedger;
exports.applyRenameMigrations = applyRenameMigrations;
exports.doUninstall = doUninstall;
exports.detectStackSignals = detectStackSignals;
exports.loadSkillPurposes = loadSkillPurposes;
exports.setMenuIO = setMenuIO;
// Mechanical half of install-kit: install/update/uninstall/archive/unarchive skills by moving files,
// deterministically. Claude still decides WHAT to install (mode, stack, addon opt-ins, context-code
// value, comment-style level, which skills a session doesn't need) -- this script only executes that
// decision reliably, instead of Claude hand-copying or hand-moving each file across a long narrated
// session. See skills/meta/install-kit.md (install/update/uninstall) and the `handover` skill (archive).
//
//   node install-kit.cli.js list      --library <path> [--json]
//   node install-kit.cli.js install   --library <path> --root <target> --tool claude|opencode|codex|antigravity [--no-commands] [--keep-active]
//                                      --skills a,b,c[:companion+companion] [--standards]
//                                      [--script-standard js|ts|js-and-ts] [--active-standards a,b|all|none]
//                                      [--comment-style-level none|terse|descriptive] [--context-code X7|none]
//                                      [--force] [--json]
//   node install-kit.cli.js update    --library <path> --root <target> [--skills a,b | --all] [--no-commands]
//                                      [--context-code X7|none] [--apply-migrations a,b|all] [--json]
//   node install-kit.cli.js uninstall [--library <path>] --root <target> [--skills a,b | --all] [--remove-standards] [--remove-hooks] [--json]
//   node install-kit.cli.js archive   --root <target> [--skills a,b | --all] [--json]
//   node install-kit.cli.js unarchive --root <target> [--skills a,b | --all] [--json]
//   node install-kit.cli.js merge-hooks --library <path> --root <target> [--json]
//   node install-kit.cli.js company <sync|remove|status> --root <target> [--library <path>] [--company-from <folder>]
//                                      [--company-defaults keep|drop|auto] [--force] [--dry-run] [--purge]   (install also takes the company flags)
//   node install-kit.cli.js signature <set <alias>|remove|show> --root <target> [--dry-run]   (install takes --signature <alias|none>)
//   install also takes --usage on|off and --usage-notify on|off: the feature-usage switch (which skills, commands and scripts get used, kept by a script)
//   node install-kit.cli.js mcp-scope --root <project> [--library <kit>] [--apply]   plan (or with --apply do) moving the kit's user-level MCP servers into the project; install and update take --mcp-scope project|off
//   node install-kit.cli.js mods --root <target> [--library <kit>] [--mods recommended|all|a,b] [--mods-scope project|user] [--batch on|off]   (install also takes --batch)
//     --mods installs Claude Code mods together with what they need: a mod named on the command line pulls in its skills (install) or refuses with the exact fix (mods command);
//     recommended = the mods whose skills, standards or context code are really there; all = every mod whose needs are met; none = skip. Table: install-kit.mods.json
//     the batch mod (one read-only tool, mcp__batch__run): reports whether it is enabled (user or project settings), offers the install,
//     warns when it is enabled without the session-budget skill; --batch on|off runs claude plugin install|uninstall batch@ai-dev-kit-mods --scope project
//
// Testing the prompts: AI_DEV_KIT_INTERACTIVE=1 forces them on piped input (one answer per line; a closed input means Enter).
//
// Interactive mode: run any command with a required flag left out on a real terminal (stdin and
// stdout both a TTY) and the CLI prompts for exactly the missing pieces -- a plain numbered menu
// ("1) claude  2) opencode  3) codex -- type a number"), comma-separated numbers for a multi-pick,
// plain text otherwise -- then proceeds exactly as if those flags had been passed. Anything already
// given on the command line is never re-asked. Built on node:readline only, deliberately: this file
// ships as plain .js with no npm install step (the kit's install-everywhere promise), so it cannot
// depend on a package that would only exist after `npm install`. This path exists for a human running
// the script directly, or an agent with no multiple-choice widget of its own (OpenCode/Codex); Claude
// Code always passes every flag explicitly and so never triggers it, --json callers should too.
//
// No network. Reads the manifest at <target>/.ai-dev-kit.json to know what the kit itself installed
// (and, for archive/unarchive, what it moved aside), so no command ever touches a folder it didn't create.
const fs = require("node:fs");
const crypto = require("node:crypto");
const os = require("node:os");
const path = require("node:path");
const readline = require("node:readline");
const childProcess = require("node:child_process");
const verifyModule = require("./install-kit.verify");
const select = require("./install-kit.select");
const company = require("./install-kit.company");
const mcpscope = require("./install-kit.mcpscope");
const sig = require("./install-kit.signature");
const variants = require("./install-kit.variants");
const ext = require("./install-kit.external");
const modsLib = require("./install-kit.mods");
const skill_scope_move_1 = require("./skill-scope.move");
Object.defineProperty(exports, "readManifest", { enumerable: true, get: function () { return skill_scope_move_1.readManifest; } });
Object.defineProperty(exports, "writeManifest", { enumerable: true, get: function () { return skill_scope_move_1.writeManifest; } });
Object.defineProperty(exports, "doArchive", { enumerable: true, get: function () { return skill_scope_move_1.doArchive; } });
Object.defineProperty(exports, "doUnarchive", { enumerable: true, get: function () { return skill_scope_move_1.doUnarchive; } });
const { verify, ROOTS } = verifyModule;
const EXCLUDE_DIRS = new Set(['commands']);
const EXCLUDE_NAMES = new Set(['README.md']);
// UNIVERSAL_SKILLS is the core kit: installed on every project with no question. It mirrors skill-scope.md's universal list --
// keep both in sync by hand. Everything else is an opt-in group (OPT_GROUPS below). The archivable list is derived from
// skill-scope.triggers.json.
const UNIVERSAL_SKILLS = [
    'skill-scope', 'handover', 'session-budget',
    'agent-usage', 'mode-kernel', 'pre-merge-gate', 'pre-commit', 'debug-protocol',
    'intent-capture', 'plan-first', 'interpretation-checkpoint',
];
// Read from skill-scope.triggers.json (the single source) so a new archivable skill needs no edit here.
exports.ARCHIVABLE_SKILLS = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'skill-scope.triggers.json'), 'utf8')).skills);
// ---- Slash commands: copied from skills/commands/*.md, tracked in the manifest, refreshed by update, removed by uninstall.
// A command needs one skill. It is read from the template: `auto.js run <skill>` first (an archivable skill's command),
// else the first `{{skill-root}}/<skill>/` path. Templates with no script name theirs here.
const COMMAND_NEEDS_FALLBACK = { eta: 'plan-first', kit: null, format: null, pickup: 'handover' };
function listCommands(libraryRoot) {
    const dir = path.join(libraryRoot, 'skills', 'commands');
    if (!fs.existsSync(dir))
        return [];
    return fs.readdirSync(dir).filter((n) => n.endsWith('.md')).map((n) => {
        const body = fs.readFileSync(path.join(dir, n), 'utf8');
        const name = n.slice(0, -3);
        const runs = [...new Set([...body.matchAll(/(?:auto\.js|"\$A") run ([a-z0-9-]+)/g)].map((m) => m[1]))];
        const paths = [...new Set([...body.matchAll(/\{\{skill-root\}\}\/([a-z0-9-]+)\//g)].map((m) => m[1]))];
        const any = runs.length ? runs : paths;
        const needs = any.length ? any[0] : (name in COMMAND_NEEDS_FALLBACK ? COMMAND_NEEDS_FALLBACK[name] : undefined);
        if (needs === undefined)
            throw new Error(`command "${name}" names no skill and has no entry in COMMAND_NEEDS_FALLBACK`);
        return { name, needs, needsAny: any.length ? any : needs ? [needs] : [], body };
    });
}
function commandsDirOf(manifest) {
    if (!manifest.skillRoot)
        return null;
    return commandsAreSkills(manifest) ? manifest.skillRoot : path.join(path.dirname(manifest.skillRoot), 'commands');
}
function commandsAreSkills(manifest) {
    return manifest.tool === 'codex' || manifest.tool === 'antigravity';
}
function commandAsSkill(name, rendered) {
    const text = rendered.replace(/\r\n/g, '\n');
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text);
    const description = (front && /^description:[ \t]*(.+)$/m.exec(front[1])?.[1]) || `Kit command ${name}`;
    const body = (front ? text.slice(front[0].length) : text)
        .replace(/!`([^`]*)`/g, (_m, cmd) => `Run this in the terminal and use its output:\n\n\`\`\`bash\n${cmd}\n\`\`\`\n`);
    return `---\nname: ${name}\ndescription: ${description}\n---\n\nRun only when the user invokes \`${name}\` by name. \`$ARGUMENTS\` means the text typed after that name; put it in place of \`$ARGUMENTS\` before running a command.\n\n${body}`;
}
function writeImplicitOff(skillDir) {
    const file = path.join(skillDir, 'agents', 'openai.yaml');
    if (fs.existsSync(file))
        return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'policy:\n  allow_implicit_invocation: false\n');
}
function removeCommandFile(abs, manifest) {
    fs.rmSync(abs);
    if (!commandsAreSkills(manifest))
        return;
    const dir = path.dirname(abs);
    fs.rmSync(path.join(dir, 'agents'), { recursive: true, force: true });
    if (!fs.readdirSync(dir).length)
        fs.rmdirSync(dir);
}
// A `!` line runs in the shell's current folder, so a relative skill path breaks after a `cd` into a subfolder.
// The git root is no anchor: a project nested inside a larger repo has its install below that root, not at it.
// So node walks up from the current folder to the nearest one holding the installed file, falling back to the relative path.
// `node <script> args` becomes ONE node process: `node -e "<walker>" -- args`. The older form nested a `$(node -p ...)` substitution inside the
// command, which PowerShell reads differently (the first argument was taken as a module path and the command crashed). The walker holds no `$`,
// backtick or double quote, so bash and PowerShell pass it through unchanged; `--` keeps flags like --write away from node itself.
function nodeLauncher(rel) {
    const js = `let d=process.cwd(),f='${rel}',p;for(;;){p=d+'/'+f;if(require('fs').existsSync(p))break;let u=require('path').dirname(d);if(u===d){p=f;break}d=u}process.exit(require('child_process').spawnSync(process.execPath,[p,...process.argv.slice(1)],{stdio:'inherit'}).status)`;
    return `node -e "${js}" --`;
}
function anchored(rel) {
    const js = `let d=process.cwd();const f='${rel}';for(;;){if(require('fs').existsSync(d+'/'+f))break;const p=require('path').dirname(d);if(p===d){d='.';break}d=p}d+'/'+f`;
    return `"$(node -p "${js}")"`;
}
// A command with several kinds (/audit, /figma) is written once in the library and tailored here to what the project installed, so
// its description, argument hint, shell branches and instructions name only kinds that can run. Template syntax (all removed on install):
//   {{kinds name=skill name=skill ...}}   first line: kind -> skill, in default order
//   {{kinds}}                             installed kind names joined by |   {{default}}  the first installed kind
//   {{#skill X}}...{{/skill}}             kept only when skill X is installed (a whole line, or inline)
//   {{#multi}}...{{/multi}}               kept only when two or more kinds are installed
//   {{#solo X}}...{{/solo}}               kept only when X is the one and only installed kind
function tailorCommand(body, manifest) {
    const head = /^\{\{kinds ([^}]+)\}\}\r?\n/m.exec(body);
    if (!head)
        return body;
    const has = (skill) => !!(manifest.skills[skill] || manifest.archived[skill]);
    const pairs = head[1].trim().split(/\s+/).map((p) => p.split('='));
    const on = pairs.filter(([, skill]) => has(skill));
    let out = body.replace(head[0], '');
    const block = (tag, keep) => {
        const line = new RegExp(`^\\{\\{#${tag}( [a-z0-9-]+)?\\}\\}(.*?)\\{\\{/${tag}\\}\\}\\r?\\n`, 'gm');
        const inline = new RegExp(`\\{\\{#${tag}( [a-z0-9-]+)?\\}\\}([\\s\\S]*?)\\{\\{/${tag}\\}\\}`, 'g');
        const pick = (_m, arg, inner, nl) => (keep((arg || '').trim()) ? inner + nl : '');
        out = out.replace(line, (m, a, i) => pick(m, a, i, '\n')).replace(inline, (m, a, i) => pick(m, a, i, ''));
    };
    block('skill', (s) => has(s));
    block('multi', () => on.length > 1);
    block('solo', (s) => on.length === 1 && has(s));
    return out.replace(/\{\{kinds\}\}/g, on.map(([k]) => k).join('|')).replace(/\{\{default\}\}/g, on[0] ? on[0][0] : '');
}
function renderCommand(body, manifest) {
    const root = manifest.skillRoot.split(path.sep).join('/');
    return tailorCommand(body, manifest).replace(/\bnode \{\{skill-root\}\}(\/[^\s`]*)/g, (_m, rest) => nodeLauncher(root + rest))
        .replace(/\{\{skill-root\}\}(\/[^\s`]*)/g, (_m, rest) => anchored(root + rest))
        .replace(/\{\{skill-root\}\}/g, root).replace(/(?<![\w./@-])coding-standards\//g, root + '/coding-standards/');
}
const sha = (text) => crypto.createHash('sha1').update(text).digest('hex');
// A command written by its own skill's setup script is left to that script (none ships today).
// Every other command, add-on ones included (/diagram, /ctx, /figma), is installed here once its skill is.
const SELF_INSTALLED_COMMANDS = new Set(['narration']);
function eligibleCommand(c, manifest, catalog) {
    if (c.needs === null)
        return true;
    if (SELF_INSTALLED_COMMANDS.has(c.name))
        return false;
    return c.needsAny.some((n) => (manifest.skills[n] || manifest.archived[n]) && !!catalog[n]);
}
function syncCommands(root, manifest, library, opts) {
    const result = { added: [], updated: [], removed: [], kept: [] };
    const dirRel = commandsDirOf(manifest);
    if (!dirRel)
        return result;
    manifest.commands = manifest.commands || {};
    const catalog = listSkills(library);
    const libraryCommands = listCommands(library);
    // A command the kit no longer ships: remove the unedited copy it wrote; an edited one stays, untracked.
    if (libraryCommands.length) {
        const shipped = new Set(libraryCommands.map((c) => c.name));
        for (const [name, rec] of Object.entries(manifest.commands)) {
            if (shipped.has(name))
                continue;
            const gone = path.join(root, rec.file);
            if (!fs.existsSync(gone)) { /* already removed by hand */ }
            else if (sha(fs.readFileSync(gone, 'utf8')) === rec.sha) {
                removeCommandFile(gone, manifest);
                result.removed.push(rec.file);
            }
            else
                result.kept.push(`/${name}: no longer shipped by the kit, edited since it was written, left alone`);
            delete manifest.commands[name];
        }
    }
    for (const c of libraryCommands) {
        if (!eligibleCommand(c, manifest, catalog))
            continue;
        const asSkill = commandsAreSkills(manifest);
        if (asSkill && (manifest.skills[c.name] || manifest.archived[c.name])) {
            delete manifest.commands[c.name];
            continue;
        }
        const rel = asSkill ? path.join(dirRel, c.name, 'SKILL.md') : path.join(dirRel, c.name + '.md');
        const abs = path.join(root, rel);
        const text = asSkill ? commandAsSkill(c.name, renderCommand(c.body, manifest)) : renderCommand(c.body, manifest);
        if (asSkill)
            writeImplicitOff(path.dirname(abs));
        const tracked = manifest.commands[c.name];
        const exists = fs.existsSync(abs);
        if (!exists) {
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, text);
            manifest.commands[c.name] = { file: rel.split(path.sep).join('/'), sha: sha(text) };
            result.added.push(c.name);
        }
        else if (tracked) {
            const current = fs.readFileSync(abs, 'utf8');
            if (sha(current) === tracked.sha) {
                if (current !== text) {
                    fs.writeFileSync(abs, text);
                    manifest.commands[c.name].sha = sha(text);
                    result.updated.push(c.name);
                }
            }
            else if (opts.force) {
                fs.writeFileSync(abs, text);
                manifest.commands[c.name].sha = sha(text);
                result.updated.push(c.name);
            }
            else {
                result.kept.push(`/${c.name}: edited since the kit wrote it, left alone (pass --force to overwrite)`);
            }
        }
        else if (opts.force) {
            fs.writeFileSync(abs, text);
            manifest.commands[c.name] = { file: rel.split(path.sep).join('/'), sha: sha(text) };
            result.updated.push(c.name);
        }
        else {
            // A file of that name the kit did not write (another harness, or an earlier kit install whose manifest is gone). The kit's command is the
            // one the rest of the kit expects, so the old file is kept beside it as <name>.md.orig (not loaded as a command) and the kit's is installed.
            fs.copyFileSync(abs, abs + '.orig');
            fs.writeFileSync(abs, text);
            manifest.commands[c.name] = { file: rel.split(path.sep).join('/'), sha: sha(text) };
            result.updated.push(c.name);
            result.kept.push(`/${c.name}: an existing file the kit did not write was replaced; the old one is saved as ${rel.split(path.sep).join('/')}.orig`);
        }
    }
    return result;
}
// Removes tracked commands that are unedited and whose skill is gone (or all of them with all=true).
function pruneCommands(root, manifest, all, library) {
    const removed = [], kept = [];
    if (!manifest.commands)
        return { removed, kept };
    const needs = new Map();
    if (library) {
        try {
            for (const c of listCommands(library))
                needs.set(c.name, c.needs === null ? null : c.needsAny);
        }
        catch { /* fall through: treated as unknown */ }
    }
    for (const [name, rec] of Object.entries(manifest.commands)) {
        const need = needs.get(name);
        const skillGone = need !== undefined && need !== null && !need.some((n) => manifest.skills[n] || manifest.archived[n]);
        if (!all && !skillGone)
            continue;
        const abs = path.join(root, rec.file);
        if (!fs.existsSync(abs)) {
            delete manifest.commands[name];
            continue;
        }
        if (sha(fs.readFileSync(abs, 'utf8')) === rec.sha) {
            removeCommandFile(abs, manifest);
            removed.push(rec.file);
        }
        else
            kept.push(`${rec.file}: edited since the kit wrote it, left alone`);
        delete manifest.commands[name];
    }
    const dir = commandsDirOf(manifest);
    if (dir && !commandsAreSkills(manifest) && fs.existsSync(path.join(root, dir)) && fs.readdirSync(path.join(root, dir)).length === 0)
        fs.rmdirSync(path.join(root, dir));
    return { removed, kept };
}
// Archived skills sit in <tool-dir>/archived-skills/; an install made before the rename keeps its skills-archive/ folder.
function archiveDirName(toolDir) {
    return !fs.existsSync(path.join(toolDir, 'archived-skills')) && fs.existsSync(path.join(toolDir, 'skills-archive')) ? 'skills-archive' : 'archived-skills';
}
// install, update and uninstall must reach archived skills there.
function archiveRootOf(root, manifest) {
    const toolDir = path.join(root, path.dirname(manifest.skillRoot));
    return path.join(toolDir, archiveDirName(toolDir));
}
// Categories skill-scope.md says are "never part of Everything/Pick/Auto-detect by default" --
// excluded from both the Auto-detect default and the Everything preset; still reachable through
// "Pick individually".
function isMeta(relDir, name) {
    return relDir === 'meta' && name.startsWith('install-kit');
}
// Discover every skill + its companions under the library's skills/ tree.
function listSkills(libraryRoot) {
    const skillsRoot = path.join(libraryRoot, 'skills');
    const out = {};
    function walk(absDir, relDir) {
        const entries = fs.readdirSync(absDir, { withFileTypes: true });
        const names = entries
            .map((e) => e.name)
            // .ts files are dev-time source for a compiled .js companion -- never an installable artifact.
            .filter((n) => !EXCLUDE_NAMES.has(n) && !isMeta(relDir, n) && !n.endsWith('.ts'));
        // A skill file opens with frontmatter; a bare .md (bench notes, prompt rules) is documentation, never installable.
        const isSkillDoc = (n) => {
            try {
                return fs.readFileSync(path.join(absDir, n), 'utf8').replace(/^﻿/, '').startsWith('---');
            }
            catch {
                return false;
            }
        };
        const mdStems = names.filter((n) => n.endsWith('.md') && isSkillDoc(n)).map((n) => n.slice(0, -3));
        const skillNames = mdStems.filter((s) => !mdStems.some((other) => other !== s && s.startsWith(other + '.')));
        const claimed = new Set(skillNames.map((s) => s + '.md'));
        for (const skillName of skillNames) {
            if (out[skillName])
                throw new Error(`duplicate skill name "${skillName}" found in ${relDir} and ${out[skillName].dir}`);
            const companions = [];
            for (const n of names) {
                if (n === skillName + '.md')
                    continue;
                if (n.startsWith(skillName + '.')) {
                    companions.push({ src: n, target: n.slice(skillName.length + 1) });
                    claimed.add(n);
                }
            }
            out[skillName] = { dir: relDir, companions };
        }
        for (const e of entries) {
            if (!e.isDirectory())
                continue;
            if (EXCLUDE_DIRS.has(e.name))
                continue;
            if (claimed.has(e.name))
                continue; // consumed as a companion directory (e.g. personality.personas/)
            walk(path.join(absDir, e.name), relDir ? `${relDir}/${e.name}` : e.name);
        }
    }
    walk(skillsRoot, '');
    return out;
}
// The standards live inside the coding-standards skill (<skill-root>/coding-standards/), not in a project-level folder, so the
// installed text names that folder. Set by install and update once the standards are part of the install; null leaves text as is.
let stdPrefix = null;
function setStandardsPrefix(p) { stdPrefix = p; }
function standardsDirFor(skillRoot) { return skillRoot.split(path.sep).join('/').replace(/\/+$/, '') + '/coding-standards/'; }
// inside = the file sits in the standards folder itself, so a path into it is written relative to it (shorter than before); any other
// file gets the full path from the project root. A bare "coding-standards/" (no file after it) is left as it was.
function toInstalledPaths(text, inside = false) {
    if (!stdPrefix)
        return text;
    return inside
        ? text.replace(/(?<![\w./@-])coding-standards\/(?=[\w.])/g, '')
        : text.replace(/(?<![\w./@-])coding-standards\/(?=[\w.])/g, () => stdPrefix);
}
function copyRecursive(src, dest) {
    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true });
        for (const name of fs.readdirSync(src))
            copyRecursive(path.join(src, name), path.join(dest, name));
    }
    else {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
    }
}
function filesDiffer(a, b) {
    if (!fs.existsSync(a) || !fs.existsSync(b))
        return true;
    const sa = fs.statSync(a), sb = fs.statSync(b);
    if (sa.isDirectory() || sb.isDirectory())
        return true;
    return !fs.readFileSync(a).equals(fs.readFileSync(b));
}
// Parses an entry like "mcp-manager:stitch+image-gen" or "handover" into { name, only: Set|null }.
function parseSkillToken(token) {
    const [name, companionList] = token.split(':');
    const only = companionList ? new Set(companionList.split('+').filter(Boolean)) : null;
    return { name: name.trim(), only };
}
// Companions that always install with their skill, even when a companion filter names only some (mcp-manager:stitch).
const CORE_COMPANIONS = { 'mcp-manager': ['config', 'backends'] };
function companionStem(targetName) {
    // "install-hook.js" -> "install-hook"; "roles.example.json" -> "roles.example"
    const dot = targetName.lastIndexOf('.');
    return dot === -1 ? targetName : targetName.slice(0, dot);
}
const ACTIVE_LEVEL_RE = /\*\*Active level:\s*([a-z]*)\*\*/;
const CONTEXT_CODE_ROW_RE = /(\|\s*Context code\s*\|\s*)(.*?)(\s*\|)/;
// Pulls the `<!-- hook:core -->`-marked JSON blocks out of hooks-enforcement.md, so the merge can never
// drift from what that file documents -- there is exactly one source of truth for the sample hooks.
function extractCoreHooks(libraryRoot) {
    const p = path.join(libraryRoot, 'skills', 'models', 'claude', 'hooks-enforcement.md');
    const body = fs.readFileSync(p, 'utf8');
    const re = /<!-- hook:core -->\s*```json\s*([\s\S]*?)```/g;
    const configs = [];
    let m;
    while ((m = re.exec(body)))
        configs.push(JSON.parse(m[1]));
    return configs;
}
// Hooks an older kit installed and this one deliberately dropped. They are removed on merge so a project is not left running them.
// Skill archiving is user-triggered only now (/next, /archive), so the session-start and per-prompt skill-scope hooks go.
const RETIRED_HOOK_RE = /skill-scope\/auto\.js apply\b/;
// Merges one or more { hooks: { <Event>: [entry, ...] } } configs into <root>/.claude/settings.json,
// adding only entries not already present (by deep equality) and never touching anything else in the file.
function mergeHooks(root, configs) {
    const p = path.join(root, '.claude', 'settings.json');
    let settings = {};
    if (fs.existsSync(p))
        settings = JSON.parse(fs.readFileSync(p, 'utf8'));
    settings.hooks = settings.hooks || {};
    const added = [];
    const retired = [];
    for (const [event, entries] of Object.entries(settings.hooks)) {
        const keep = entries.filter((e) => !(e.hooks || []).some((h) => RETIRED_HOOK_RE.test(h.command || '')));
        if (keep.length !== entries.length) {
            retired.push(event);
            settings.hooks[event] = keep;
            if (!keep.length)
                delete settings.hooks[event];
        }
    }
    for (const config of configs) {
        for (const [event, entries] of Object.entries(config.hooks || {})) {
            settings.hooks[event] = settings.hooks[event] || [];
            for (const entry of entries) {
                const exists = settings.hooks[event].some((e) => JSON.stringify(e) === JSON.stringify(entry));
                if (!exists) {
                    settings.hooks[event].push(entry);
                    added.push(event);
                }
            }
        }
    }
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(settings, null, 2) + '\n');
    return { added, retired, path: path.join('.claude', 'settings.json') };
}
function doMergeHooks(args) {
    const configs = extractCoreHooks(args.library);
    return mergeHooks(args.root, configs);
}
function coreEntries(configs) {
    return configs.flatMap((c) => Object.entries(c.hooks || {}).flatMap(([event, entries]) => entries.map((e) => ({ event, json: JSON.stringify(e) }))));
}
function readSettings(root) {
    const p = path.join(root, '.claude', 'settings.json');
    if (!fs.existsSync(p))
        return null;
    try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
    catch {
        return null;
    }
}
// True when settings.json already holds at least one entry identical to a kit core hook: the project opted in earlier.
function hasKitHooks(root, configs) {
    const settings = readSettings(root);
    if (!settings || !settings.hooks)
        return false;
    const core = coreEntries(configs);
    return Object.entries(settings.hooks).some(([event, entries]) => entries.some((e) => core.some((c) => c.event === event && c.json === JSON.stringify(e))));
}
// Removes only entries identical to a kit core hook; every other hook and setting stays.
function removeKitHooks(root, configs) {
    const p = path.join(root, '.claude', 'settings.json');
    const settings = readSettings(root);
    if (!settings || !settings.hooks)
        return 0;
    const core = coreEntries(configs);
    let removed = 0;
    for (const event of Object.keys(settings.hooks)) {
        const kept = settings.hooks[event].filter((e) => {
            const hit = core.some((c) => c.event === event && c.json === JSON.stringify(e));
            if (hit)
                removed++;
            return !hit;
        });
        if (kept.length)
            settings.hooks[event] = kept;
        else
            delete settings.hooks[event];
    }
    if (!Object.keys(settings.hooks).length)
        delete settings.hooks;
    if (removed)
        fs.writeFileSync(p, JSON.stringify(settings, null, 2) + '\n');
    return removed;
}
function coreHooksOrNull(library) {
    try {
        return extractCoreHooks(library || defaultLibraryGuess());
    }
    catch {
        return null;
    }
}
// The read-only help commands (/kit, /role, /archive list ...) answer from a UserPromptSubmit hook, so they cost no model call.
// It is added whenever skill-scope is installed, with no question: it only touches those prompts, fails open, and does nothing
// when the script is missing. The entry is read from the same <!-- hook:core --> block merge-hooks uses, so there is one copy.
const HELP_HOOK_MARK = 'skill-scope/hook.js';
function helpHookConfigs(library) {
    return (coreHooksOrNull(library) ?? []).filter((c) => JSON.stringify(c).includes(HELP_HOOK_MARK));
}
const BACKENDS_HOOK = { hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'test -f .claude/skills/skill-scope/backends-line.js && node .claude/skills/skill-scope/backends-line.js || true' }] }] } };
const ANTIGRAVITY_HOOK_NAME = 'ai-dev-kit-backends';
function ensureAntigravityHook(root) {
    const p = path.join(root, '.agents', 'hooks.json');
    let hooks = {};
    if (fs.existsSync(p)) {
        try {
            hooks = JSON.parse(fs.readFileSync(p, 'utf8'));
        }
        catch {
            return [];
        }
    }
    if (hooks[ANTIGRAVITY_HOOK_NAME])
        return [];
    hooks[ANTIGRAVITY_HOOK_NAME] = { SessionStart: [{ type: 'command', command: 'node .agents/skills/skill-scope/backends-line.js --antigravity' }] };
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(hooks, null, 2) + '\n');
    return ['SessionStart'];
}
function writeJsonHook(file, apply) {
    let json = {};
    if (fs.existsSync(file)) {
        try {
            json = JSON.parse(fs.readFileSync(file, 'utf8'));
        }
        catch {
            return [];
        }
    }
    if (!apply(json))
        return [];
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
    return ['PostToolUse'];
}
const OPENCODE_LOG_DB_PLUGIN = `import { spawnSync } from 'node:child_process'

export const AiDevKitLogDb = async ({ directory }) => ({
  'experimental.chat.system.transform': async (input, output) => {
    const run = spawnSync('node', ['.opencode/skills/log-db/cli.js', 'line'], { cwd: directory, encoding: 'utf8' })
    if (run.stdout) output.system.push(run.stdout.trim())
  },
  'tool.execute.after': async (input, output) => {
    if (input.tool !== 'bash') return
    const payload = JSON.stringify({ tool_name: 'bash', tool_input: input.args, tool_response: output.output, cwd: directory })
    const run = spawnSync('node', ['.opencode/skills/log-db/hook.js', 'opencode'], { cwd: directory, input: payload, encoding: 'utf8' })
    try { const digest = JSON.parse(run.stdout).output; if (digest) output.output = digest } catch {}
  },
})
`;
function ensureLogDbHook(root, tool, skills, library) {
    if (!skills.includes('log-db'))
        return [];
    if (tool === 'codex') {
        return writeJsonHook(path.join(root, '.codex', 'hooks.json'), (json) => {
            json.hooks = json.hooks || {};
            const start = !JSON.stringify(json.hooks.SessionStart || []).includes('log-db/cli.js');
            if (start)
                json.hooks.SessionStart = [...(json.hooks.SessionStart || []), { hooks: [{ type: 'command', command: 'node .agents/skills/log-db/cli.js line' }] }];
            json.hooks.PostToolUse = json.hooks.PostToolUse || [];
            if (JSON.stringify(json.hooks.PostToolUse).includes('log-db/hook.js'))
                return start;
            json.hooks.PostToolUse.push({ matcher: 'Bash', hooks: [{ type: 'command', command: 'node .agents/skills/log-db/hook.js codex' }] });
            return true;
        });
    }
    if (tool === 'antigravity') {
        return writeJsonHook(path.join(root, '.agents', 'hooks.json'), (json) => {
            if (json['ai-dev-kit-log-db']?.SessionStart)
                return false;
            json['ai-dev-kit-log-db'] = { SessionStart: [{ type: 'command', command: 'node .agents/skills/log-db/cli.js line --antigravity' }], PostToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node .agents/skills/log-db/hook.js antigravity' }] }] };
            return true;
        });
    }
    if (tool === 'opencode') {
        const file = path.join(root, '.opencode', 'plugins', 'ai-dev-kit-log-db.js');
        if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === OPENCODE_LOG_DB_PLUGIN)
            return [];
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, OPENCODE_LOG_DB_PLUGIN);
        return ['tool.execute.after'];
    }
    try {
        mergeHooks(root, [{ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'test -f .claude/skills/log-db/cli.js && node .claude/skills/log-db/cli.js line || true' }] }] } }]);
    }
    catch {
        return [];
    }
    const mod = ensureMod('output-vault', 'project', root, library, () => modScope('output-vault', root) !== undefined);
    if (mod.warning)
        console.error(mod.warning);
    return mod.state === 'installed' ? ['output-vault'] : [];
}
function ensureHelpHook(root, tool, skills, library) {
    const logDb = ensureLogDbHook(root, tool, skills, library);
    if (!skills.includes('skill-scope'))
        return logDb;
    if (tool === 'antigravity')
        return [...logDb, ...ensureAntigravityHook(root)];
    if (tool !== 'claude')
        return logDb;
    const cfg = [...helpHookConfigs(library), BACKENDS_HOOK];
    try {
        return mergeHooks(root, cfg).added;
    }
    catch {
        return [];
    } // an unreadable settings.json is left alone
}
// Keeps the part of a variant block that matches this install (see install-kit.variants.ts). A malformed block leaves the text
// as it is: extra text in a skill is better than missing text.
function applyVariants(text, ctx) {
    if (!ctx || !variants.hasVariants(text))
        return text;
    try {
        return variants.renderVariants(text, ctx);
    }
    catch {
        return text;
    }
}
// What a render sees: this install's tool and OS, and the backend lists the project allows. The new --ai answers win over the file
// only where writeAiBackends would write them (a key already in the file is kept unless --force), so install and update agree.
function variantCtxFor(root, tool, ai, force) {
    let cur = {};
    try {
        cur = JSON.parse(fs.readFileSync(path.join(root, '.claude', 'ai-backends.json'), 'utf8'));
    }
    catch { /* none yet */ }
    const eff = { ...cur };
    for (const [f, list] of Object.entries(ai || {}))
        if (!(f in cur) || force)
            eff[f] = list;
    return variants.buildVariantCtx(tool, eff);
}
// Copies one companion file or folder, rendering variant blocks in the .md files. Returns whether anything changed on disk.
function syncCompanion(src, dest, ctx) {
    if (fs.statSync(src).isDirectory()) {
        fs.mkdirSync(dest, { recursive: true });
        let changed = false;
        for (const name of fs.readdirSync(src))
            if (syncCompanion(path.join(src, name), path.join(dest, name), ctx))
                changed = true;
        return changed;
    }
    if ((ctx || stdPrefix) && /\.md$/i.test(src)) {
        const text = toInstalledPaths(applyVariants(fs.readFileSync(src, 'utf8'), ctx));
        if (fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === text)
            return false;
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, text);
        return true;
    }
    if (!filesDiffer(src, dest))
        return false;
    copyRecursive(src, dest);
    return true;
}
// Copies one skill (by name) from the library into the target skill root.
function installOneSkill(libraryRoot, absSkillRoot, catalog, token, opts) {
    const { name, only } = parseSkillToken(token);
    const entry = catalog[name];
    if (!entry)
        return { name, error: `not found in library: ${name}` };
    const destDir = path.join(absSkillRoot, name);
    const srcSkillFile = path.join(libraryRoot, 'skills', entry.dir, name + '.md');
    let changed = false;
    let newBody = toInstalledPaths(applyVariants(fs.readFileSync(srcSkillFile, 'utf8'), opts.variantCtx), name === 'coding-standards');
    // A skill whose frontmatter says `command-only: true` is reached through its slash command, so it installs as GUIDE.md: no SKILL.md,
    // no second entry in the slash menu and no always-on description. The command tells the model when to read the guide.
    const commandOnly = /^command-only:[ \t]*true[ \t]*\r?$/m.test(newBody.split(/^---\r?$/m)[1] ?? '');
    const destSkillFile = path.join(destDir, commandOnly ? 'GUIDE.md' : 'SKILL.md');
    if (commandOnly)
        newBody = newBody.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
    const staleSkillFile = path.join(destDir, 'SKILL.md');
    if (commandOnly && fs.existsSync(staleSkillFile)) {
        fs.rmSync(staleSkillFile);
        changed = true;
    }
    if (name === 'comment-style') {
        const existing = fs.existsSync(destSkillFile) ? fs.readFileSync(destSkillFile, 'utf8') : null;
        const existingLevel = existing && ACTIVE_LEVEL_RE.exec(existing);
        const level = opts.commentStyleLevel || (existingLevel && existingLevel[1]) || null;
        if (level)
            newBody = newBody.replace(ACTIVE_LEVEL_RE, `**Active level: ${level}**`);
    }
    if (!fs.existsSync(destSkillFile) || fs.readFileSync(destSkillFile, 'utf8') !== newBody) {
        fs.mkdirSync(destDir, { recursive: true });
        fs.writeFileSync(destSkillFile, newBody);
        changed = true;
    }
    const core = CORE_COMPANIONS[name] ?? [];
    const companions = only ? entry.companions.filter((c) => only.has(companionStem(c.target)) || core.includes(companionStem(c.target))) : entry.companions;
    for (const c of companions) {
        const src = path.join(libraryRoot, 'skills', entry.dir, c.src);
        const dest = path.join(destDir, c.target);
        if (syncCompanion(src, dest, opts.variantCtx))
            changed = true;
    }
    return { name, changed, companions: companions.map((c) => c.target) };
}
function stripTemplatePreamble(body) {
    const marker = /^# \[?CLAUDE\.md \| AGENTS\.md\]?/m;
    const m = marker.exec(body);
    return m ? body.slice(m.index) : body;
}
function applyContextCode(body, contextCode) {
    if (contextCode === 'none' || !contextCode) {
        return body.replace(/^\|\s*Context code\s*\|.*?\|\n?/m, '');
    }
    return body.replace(CONTEXT_CODE_ROW_RE, (_match, a, _b, c) => `${a}${contextCode}${c}`);
}
// Deletes Skill-Triggers rows whose `Skill` column names a skill not in `installedNames` -- the
// template ships with rows for the common universal skills, but a bare install may lack one of them.
function pruneSkillTriggers(body, installedNames) {
    const sectionRe = /## Skill Triggers[\s\S]*?(?=\n## |\s*$)/;
    const m = sectionRe.exec(body);
    if (!m)
        return body;
    const kept = m[0].split('\n').filter((line) => {
        const row = /^\|(.+)\|(.+)\|\s*$/.exec(line);
        if (!row)
            return true;
        const cell = row[2].trim();
        if (!cell || /^-+$/.test(cell) || cell.toLowerCase() === 'skill')
            return true;
        const code = /`([^`]+)`/.exec(cell);
        return code ? installedNames.has(code[1]) : true;
    });
    return body.slice(0, m.index) + kept.join('\n') + body.slice(m.index + m[0].length);
}
// Drops the whole Parallel-Session Coordination section unless role-session is installed -- it only
// applies to projects actually running the parallel-session system.
function removeParallelSessionSection(body, roleSessionInstalled) {
    if (roleSessionInstalled)
        return body;
    return body.replace(/\n?## Parallel-Session Coordination[\s\S]*?(?=\n## |\s*$)/, '');
}
// The Active Standards table's row label -> the key used to select/deselect it. "Script standard"
// (resolved separately, below -- it names a file, not a yes/no) and "Framework"/"CSS Framework"
// (left untouched -- no reliable auto-detected value to fill in from the terminal flow) are
// deliberately absent, so pruning never touches those three rows.
exports.STANDARD_ROW_LABELS = {
    css: 'CSS standard',
    html: 'HTML standard',
    git: 'Git standard',
    versioning: 'Versioning standard',
    seo: 'SEO standard',
    performance: 'Performance standard',
    accessibility: 'Accessibility standard',
    qa: 'QA standard',
    ai: 'AI standard',
    design: 'Design standard',
    ui: 'UI standard',
};
const ACTIVE_STANDARDS_SECTION_RE = /## Active Standards[\s\S]*?(?=\n## |\s*$)/;
const SCRIPT_STANDARD_ROW_RE = /(\|\s*Script standard\s*\|\s*`(?:coding-standards\/)?)\[js-standards OR ts-standards OR js-and-ts-standards\](\.md`\s*\|)/;
// Resolves the Script-standard placeholder to the one file that actually applies (RULE from
// index.md: "a project uses exactly one script standard"), and -- per coding-standards/README.md's
// own setup instructions ("Update the Active Standards table... Remove rows for standards that do
// not apply") -- drops the rows for standards the project doesn't use, instead of leaving every
// one of the ten present for the user to prune by hand later.
function applyActiveStandards(body, opts) {
    let out = body;
    if (opts.scriptStandard) {
        out = out.replace(SCRIPT_STANDARD_ROW_RE, `$1${opts.scriptStandard}-standards$2`);
    }
    if (opts.active) {
        const m = ACTIVE_STANDARDS_SECTION_RE.exec(out);
        if (m) {
            const kept = m[0].split('\n').filter((line) => {
                const row = /^\|\s*([^|]+?)\s*\|/.exec(line);
                if (!row)
                    return true;
                const label = row[1].trim();
                const key = Object.keys(exports.STANDARD_ROW_LABELS).find((k) => exports.STANDARD_ROW_LABELS[k] === label);
                return !key || opts.active.has(key);
            });
            out = out.slice(0, m.index) + kept.join('\n') + out.slice(m.index + m[0].length);
        }
    }
    return out;
}
// Fills the project rows the installer can detect: name (package.json "name", else the folder name), framework and CSS framework
// (package.json dependencies), and the token prefix from the chosen signature. Anything it cannot detect stays a placeholder.
const FRAMEWORK_PKGS = [['next', 'Next.js'], ['astro', 'Astro'], ['nuxt', 'Nuxt'], ['@sveltejs/kit', 'SvelteKit'], ['svelte', 'Svelte'], ['vue', 'Vue'], ['react', 'React'], ['@angular/core', 'Angular'], ['vite', 'Vite']];
const CSS_PKGS = [['bootstrap', 'Bootstrap'], ['tailwindcss', 'Tailwind CSS']];
function detectProject(root) {
    const pkg = readJsonSafe(path.join(root, 'package.json')) || {};
    const deps = { ...pkg.devDependencies, ...pkg.dependencies };
    const raw = typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.replace(/^@[^/]+\//, '') : path.basename(path.resolve(root));
    const name = raw.split(/[-_.\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    const label = (list) => {
        const hit = list.find(([p]) => deps[p]);
        if (!hit)
            return undefined;
        const v = /\d+(\.\d+)*/.exec(String(deps[hit[0]]));
        return hit[1] + (v ? ' ' + v[0] : '');
    };
    return { name, framework: label(FRAMEWORK_PKGS), css: label(CSS_PKGS) };
}
// Idle-cost trim: a protocol file is read every session, so rows still holding a template placeholder ("[e.g. ...]",
// "frameworks/[framework].md") and the template's own intro line carry no information and are dropped at install time.
function dropUnfilledRows(body) {
    const rows = /^\|[^|\n]*\|\s*(?:\[[^\]\n]*\]|`coding-standards\/frameworks\/\[[^\]\n]*\]\.md`(?: \(remove if[^)]*\))?)\s*\|[ \t]*\r?\n/gm;
    // The Context code row stays while unfilled, so verify can still report that no code was chosen.
    return body.replace(rows, (row) => (/^\|\s*Context code\s*\|/.test(row) ? row : '')).replace(/^This file is auto-loaded by your coding tool[^\n]*\n\n?/m, '');
}
function applyProjectContext(body, root, protocolFile, signature) {
    const d = detectProject(root);
    let out = body.replace(/^# \[CLAUDE\.md \| AGENTS\.md\] — \[Project Name\]/m, `# ${protocolFile} — ${d.name}`);
    out = out.replace('[Your project name]', d.name);
    if (d.framework)
        out = out.replace('[e.g. Astro 6.4.8 / Next.js / None]', d.framework);
    if (d.css)
        out = out.replace('[e.g. Bootstrap 5 / None]', d.css);
    if (signature && !/^(none|off|no)$/i.test(signature))
        out = out.replace('[e.g. `--ex-` / `--ct-` / `--my-`]', '`--' + sig.normalizeAlias(signature).replace(/-$/, '') + '-`');
    return dropUnfilledRows(out);
}
// One standards file: markdown is rewritten to the installed paths, everything else is copied as is. True when the file changed.
function copyStd(src, dest) {
    if (!/\.md$/i.test(src)) {
        if (!filesDiffer(src, dest))
            return false;
        copyRecursive(src, dest);
        return true;
    }
    const text = toInstalledPaths(fs.readFileSync(src, 'utf8'), true);
    if (fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === text)
        return false;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, text);
    return true;
}
function installStandards(libraryRoot, root, protocolFile, opts) {
    const result = { copied: [], protocolCreated: false, refused: false };
    const srcDir = path.join(libraryRoot, 'coding-standards');
    const destDir = path.join(root, opts.skillRoot ?? '', 'coding-standards');
    if (fs.existsSync(destDir) && !opts.force) {
        for (const f of (0, skill_scope_move_1.walkFiles)(srcDir)) {
            const rel = path.relative(srcDir, f);
            if (rel === 'CLAUDE.example.md' || company.isOmitted(rel, opts.omit))
                continue;
            const dest = path.join(destDir, rel);
            if (copyStd(f, dest))
                result.copied.push(rel);
        }
    }
    else {
        for (const f of (0, skill_scope_move_1.walkFiles)(srcDir)) {
            const rel = path.relative(srcDir, f);
            if (rel === 'CLAUDE.example.md' || company.isOmitted(rel, opts.omit))
                continue;
            copyStd(f, path.join(destDir, rel));
            result.copied.push(rel);
        }
    }
    const buildBody = () => {
        let body = stripTemplatePreamble(fs.readFileSync(path.join(srcDir, 'CLAUDE.example.md'), 'utf8'));
        if (opts.contextCode)
            body = applyContextCode(body, opts.contextCode);
        if (opts.installedNames) {
            body = pruneSkillTriggers(body, opts.installedNames);
            body = removeParallelSessionSection(body, opts.installedNames.has('role-session'));
        }
        if (opts.activeStandards)
            body = applyActiveStandards(body, opts.activeStandards);
        return toInstalledPaths(applyProjectContext(body, root, protocolFile, opts.signature));
    };
    // Only the tool's OWN file is replaced or appended to: with tool claude an AGENTS.md (written for other tools) is never touched, a CLAUDE.md is
    // created beside it instead. The context code is still refreshed in every protocol file that carries the kit's markers.
    const all = findExistingProtocols(root, protocolFile);
    const existing = all.filter((p) => path.basename(p).toLowerCase() === protocolFile.toLowerCase());
    let protocolAbs = path.join(root, protocolFile);
    if (!existing.length) {
        fs.writeFileSync(protocolAbs, buildBody());
        result.protocolCreated = true;
    }
    else {
        protocolAbs = existing[0];
        const mode = opts.existing || 'keep';
        if (mode === 'replace') {
            fs.copyFileSync(protocolAbs, protocolAbs + '.bak');
            fs.writeFileSync(protocolAbs, buildBody());
            result.protocolCreated = true;
            result.replaced = path.basename(protocolAbs);
        }
        else if (mode === 'append') {
            const old = fs.readFileSync(protocolAbs, 'utf8');
            if (!old.includes(APPEND_MARKER)) {
                fs.writeFileSync(protocolAbs, old.replace(/\n*$/, '\n\n') + APPEND_MARKER + '\n\n' + buildBody());
                result.appended = path.basename(protocolAbs);
            }
        }
        else if (opts.contextCode) {
            const old = fs.readFileSync(protocolAbs, 'utf8');
            const next = ensureContextCode(old, opts.contextCode);
            if (next !== old)
                fs.writeFileSync(protocolAbs, next);
            else if (opts.contextCode !== 'none' && !new RegExp('\\|\\s*Context code\\s*\\|\\s*' + escapeRe(opts.contextCode) + '\\s*\\|').test(old)) {
                result.contextCodeFailed = path.basename(protocolAbs);
            }
        }
    }
    if (opts.contextCode) {
        for (const p of all) {
            if (p === protocolAbs)
                continue;
            const old = fs.readFileSync(p, 'utf8');
            if (!/ai-dev-kit:cx:start|\|\s*Context code\s*\|/.test(old))
                continue;
            const next = ensureContextCode(old, opts.contextCode);
            if (next !== old)
                fs.writeFileSync(p, next);
        }
    }
    if (opts.agentReady)
        applyAgentReady(root, protocolAbs);
    result.protocolFile = path.basename(protocolAbs);
    if (isGitIgnored(root, result.protocolFile))
        result.ignoredProtocol = result.protocolFile;
    return result;
}
// A protocol file the project's .gitignore hides (a blanket `*.md` rule) is installed but never reaches teammates or CI; say so.
function isGitIgnored(root, rel) {
    try {
        return childProcess.spawnSync('git', ['check-ignore', '-q', '--', rel], { cwd: root, timeout: 15000 }).status === 0;
    }
    catch {
        return false;
    }
}
const APPEND_MARKER = '<!-- ai-dev-kit: coding-standards protocol appended below -->';
function escapeRe(s) {
    return s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
}
// Every CLAUDE.md / AGENTS.md variant (any letter case) already in the project root, the tool's own file first.
function findExistingProtocols(root, protocolFile) {
    let names = [];
    try {
        names = fs.readdirSync(root);
    }
    catch { /* unreadable root */ }
    const hits = names.filter((n) => /^(claude|agents)(\.local)?\.md$/i.test(n) && fs.statSync(path.join(root, n)).isFile());
    // the tool's own file first, then the other shared file, then a private .local file last
    const own = (n) => (n.toLowerCase() === protocolFile.toLowerCase() ? 0 : /\.local\.md$/i.test(n) ? 2 : 1);
    hits.sort((a, b) => own(a) - own(b));
    return hits.map((n) => path.join(root, n));
}
// Sets the Context code in an existing protocol file; inserts the row when the file has none.
function ensureContextCode(body, contextCode) {
    if (contextCode === 'none' || CONTEXT_CODE_ROW_RE.test(body))
        return applyContextCode(body, contextCode);
    const row = `| Context code | ${contextCode} |`;
    const sec = /## Project-Specific Context[\s\S]*?(?=\n## |\n---\s*\n|\s*$)/.exec(body);
    const table = '| Property | Value |\n|---|---|\n' + row + '\n';
    if (sec) {
        const lines = sec[0].split('\n');
        let last = -1;
        lines.forEach((l, i) => { if (l.startsWith('|'))
            last = i; });
        if (last >= 0) {
            lines.splice(last + 1, 0, row);
            return body.slice(0, sec.index) + lines.join('\n') + body.slice(sec.index + sec[0].length);
        }
        return body.slice(0, sec.index) + sec[0].replace(/\s*$/, '') + '\n\n' + table + body.slice(sec.index + sec[0].length);
    }
    return body.replace(/\n*$/, '\n\n') + '## Project-Specific Context\n\n' + table;
}
const AGENT_READY_LINE = 'This project is agent-ready: apply UI-BTN-19 (`data-agent-confirm` on a confirming button for an irreversible action).';
function applyAgentReady(root, protocolAbs) {
    const body = fs.readFileSync(protocolAbs, 'utf8');
    if (!body.includes(AGENT_READY_LINE))
        fs.writeFileSync(protocolAbs, body.replace(/\n*$/, '\n\n') + AGENT_READY_LINE + '\n');
    const cfgPath = path.join(root, '.claude', 'code-audit.json');
    let cfg = {};
    try {
        cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    }
    catch { /* none yet */ }
    if (cfg.agentReady === true)
        return;
    fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
    fs.writeFileSync(cfgPath, JSON.stringify({ ...cfg, agentReady: true }, null, 2) + '\n');
}
const E2E_DRIVER_FILE = ['.claude', 'e2e-drivers.json'];
function parseE2eDriver(v) {
    const s = v.trim().toLowerCase();
    if (s === 'none' || s === 'off')
        return [];
    if (s === 'both')
        return ['obscura', 'chrome'];
    if (s === 'obscura' || s === 'chrome')
        return [s];
    throw new Error('--e2e-driver must be obscura, chrome, both or none');
}
function writeE2eDrivers(root, v, hasScaffold) {
    if (v === undefined)
        return undefined;
    const drivers = parseE2eDriver(v);
    const file = path.join(root, ...E2E_DRIVER_FILE);
    if (!hasScaffold)
        return { drivers, note: 'the e2e-scaffold skill is not installed here, so no driver choice was written; install it first' };
    if (!drivers.length) {
        fs.rmSync(file, { force: true });
        return { drivers, note: 'no driver chosen; any earlier choice was removed' };
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ drivers }, null, 2) + '\n');
    return { file, drivers };
}
function syncExternals(want, refreshPresent, force) {
    const ids = new Set(want || []);
    if (refreshPresent) {
        try {
            for (const r of ext.loadRegistry())
                if (r.fetch !== 'skill' && ext.detect(r).stale)
                    ids.add(r.id);
        }
        catch { /* registry unreadable */ }
    }
    if (!ids.size)
        return undefined;
    const res = { ok: true, fetched: [], credits: [] };
    for (const id of ids) {
        const r = ext.findRef(id);
        if (!r) {
            res.fetched.push({ id, ok: false, error: 'unknown external tool (not in install-kit.external.json)', credit: '' });
            res.ok = false;
            continue;
        }
        const have = ext.detect(r);
        if (have.present && !have.stale && !force) {
            res.fetched.push({ id, ok: true, path: have.where, ref: have.fetchedRef || have.pinned, credit: ext.creditLine(r), already: true });
            continue;
        }
        const out = ext.fetchRef(r, force);
        res.fetched.push(out);
        if (out.ok)
            res.credits.push(out.credit);
        else
            res.ok = false;
    }
    return res;
}
const BATCH_ID = 'batch@ai-dev-kit-mods';
// A mod is enabled when settings.enabledPlugins names it: project scope in <root>/.claude, user scope in the Claude config folder.
function modScope(name, root) {
    const userDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
    const enabledIn = (file) => {
        try {
            return Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).enabledPlugins || {}).some(([k, v]) => k.startsWith(name + '@') && v !== false);
        }
        catch {
            return false;
        }
    };
    if (enabledIn(path.join(root, '.claude', 'settings.json')) || enabledIn(path.join(root, '.claude', 'settings.local.json')))
        return 'project';
    return enabledIn(path.join(userDir, 'settings.json')) ? 'user' : undefined;
}
function batchMod(root, library, paired, want) {
    const r = { enabled: false, paired };
    const market = library ? path.join(library, 'mods') : '<ai-dev-kit>/mods';
    if (want) {
        r.action = want === 'on' ? 'install' : 'uninstall';
        // AI_DEV_KIT_CLAUDE_BIN replaces the claude command (tests); a .js file is run with node. The arguments are constants.
        const out = spawnClaude(['plugin', r.action, BATCH_ID, '--scope', 'project'], root);
        r.ok = out.status === 0;
        if (!r.ok)
            r.error = String(out.error?.message || out.stderr || out.stdout || `claude plugin ${r.action} failed`).trim().split('\n')[0];
    }
    r.scope = modScope('batch', root);
    r.enabled = r.scope !== undefined;
    if (!r.enabled && paired)
        r.hint = `Optional batch mod (read-heavy tasks used about 28-34% fewer tokens in the kit's test): run claude plugin marketplace add "${market}" once, then claude plugin install ${BATCH_ID} --scope project, or re-run this command with --batch on.`;
    if (r.enabled && !paired)
        r.warning = 'the batch mod is enabled but the session-budget skill is not installed, so nothing tells the model when to use mcp__batch__run. Install session-budget.';
    return r;
}
exports.AI_BACKENDS = ['code', 'ollama', 'kaggle', 'unified'];
const AI_NEEDS = { review: 'implicit-state-audit', goldfish: 'plan-first', tests: 'test-run', image: 'mcp-manager', coding: 'kaggle' };
function parseAiFlag(v) {
    const m = /^(review|goldfish|tests|image|coding)=(.*)$/.exec(v || '');
    if (!m)
        return null;
    const words = m[2] === 'none' || m[2] === '' ? [] : m[2].split(/[+,]/);
    if (!words.every((w) => exports.AI_BACKENDS.includes(w)))
        return null;
    return { feature: m[1], list: exports.AI_BACKENDS.filter((b) => words.includes(b)) };
}
// Merges the chosen features into <root>/.claude/ai-backends.json. A feature already in the file is kept unless --force.
function writeAiBackends(root, ai, installed, force) {
    const file = path.join(root, '.claude', 'ai-backends.json');
    let cur = {};
    try {
        cur = JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    catch { /* none yet */ }
    let changed = false;
    for (const [f, list] of Object.entries(ai)) {
        if (!installed.includes(AI_NEEDS[f]) || (f in cur && !force))
            continue;
        cur[f] = list;
        changed = true;
    }
    if (!changed)
        return undefined;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
    return file;
}
const USAGE_MOD = 'feature-usage';
// True when the feature-usage mod is enabled in the user's Claude settings (any scope key naming it).
function usageModEnabled() {
    const dir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
    try {
        const j = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'));
        return Object.entries(j.enabledPlugins || {}).some(([k, v]) => k.startsWith(USAGE_MOD + '@') && v !== false);
    }
    catch {
        return false;
    }
}
// The tracking switch is only a file; the mod that reads it must be installed in Claude Code, or nothing is ever logged and no
// notice ever shows. So turning tracking on installs the mod too (marketplace add, then plugin install at user scope) and checks the
// result in settings.json, so the user never has to ask the AI to finish the job. A failure returns the two commands to run by hand.
// The claude command: AI_DEV_KIT_CLAUDE_BIN (tests), then PATH, then the copy the VS Code extension ships (a shell that cannot find `claude`
// still has it there). Returns null when none exists, so the caller says so plainly instead of printing a raw "not recognized" error.
function claudeBin() {
    if (process.env.AI_DEV_KIT_CLAUDE_BIN)
        return process.env.AI_DEV_KIT_CLAUDE_BIN;
    const names = process.platform === 'win32' ? ['claude.exe', 'claude.cmd', 'claude'] : ['claude'];
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
        for (const n of names) {
            try {
                if (fs.statSync(path.join(dir, n)).isFile())
                    return path.join(dir, n);
            }
            catch { /* next */ }
        }
    }
    try {
        const ext = path.join(os.homedir(), '.vscode', 'extensions');
        const dirs = fs.readdirSync(ext).filter((d) => d.startsWith('anthropic.claude-code-')).sort().reverse();
        for (const d of dirs) {
            for (const n of ['claude.exe', 'claude']) {
                const p = path.join(ext, d, 'resources', 'native-binary', n);
                if (fs.existsSync(p))
                    return p;
            }
        }
    }
    catch { /* no extensions folder */ }
    return null;
}
// One spawn path for every claude call. A .js stand-in runs through node; a .cmd shim on Windows needs a shell, so it gets ONE fully quoted
// command string (an args array plus shell:true is deprecated, DEP0190, and breaks on paths with spaces); everything else spawns directly.
function spawnClaude(args, cwd) {
    const bin = claudeBin();
    if (!bin)
        return { status: null, signal: null, output: [], pid: 0, stdout: '', stderr: '', error: new Error('the claude command was not found') };
    const opts = { cwd, encoding: 'utf8', timeout: 120000 };
    if (/\.(c|m)?js$/.test(bin))
        return childProcess.spawnSync(process.execPath, [bin, ...args], opts);
    if (process.platform !== 'win32' || !/\.(cmd|bat)$/i.test(bin))
        return childProcess.spawnSync(bin, args, opts);
    const quote = (x) => (/[\s"&|<>^()%!]/.test(x) ? '"' + x.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1') + '"' : x);
    return childProcess.spawnSync([bin, ...args].map(quote).join(' '), { ...opts, shell: true });
}
function runClaude(args, cwd) { return spawnClaude(args, cwd); }
// The kit cloned inside the project it installs into shows up as untracked and gets scanned by repo-wide skills: keep it out of git status.
function excludeKitFromGit(root, library) {
    if (!library)
        return undefined;
    const rel = path.relative(root, library);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel))
        return undefined;
    try {
        if (!fs.statSync(path.join(root, '.git')).isDirectory())
            return undefined;
        const file = path.join(root, '.git', 'info', 'exclude');
        const entry = '/' + rel.split(path.sep).join('/') + '/';
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
        if (cur.split(/\r?\n/).includes(entry))
            return undefined;
        fs.appendFileSync(file, (cur && !cur.endsWith('\n') ? '\n' : '') + entry + '\n');
        return entry;
    }
    catch {
        return undefined;
    }
}
function ensureUsageMod(library) {
    return ensureMod(USAGE_MOD, 'user', os.homedir(), library, usageModEnabled);
}
// The editor extensions are plain folders, not marketplace items, so the CLI runs each one's own install.js (every editor found, byte-verified)
// instead of leaving a manual step. A failure keeps the exact command to run by hand.
function installEditorExtensions(library, want) {
    return want.map((name) => {
        const script = library ? path.join(library, 'extensions', name, 'install.js') : '';
        if (!script || !fs.existsSync(script))
            return { name, ok: false, note: `extensions/${name}/install.js was not found in the kit folder` };
        const r = childProcess.spawnSync(process.execPath, [script], { encoding: 'utf8', timeout: 60000 });
        const text = (String(r.stdout || '') + String(r.stderr || '')).trim();
        return { name, ok: r.status === 0, note: r.status === 0 ? text.split('\n').filter((l) => /installed and verified/.test(l)).join('; ') : `${text || r.error?.message || 'failed'} Manual command: node "${script}"` };
    });
}
// Laya is the local ranking model behind prefilter. Without setup every prefilter call fails, so a ticked system1-prefilter gets it set up
// here (about 2.2 GB, shared across projects) or, when declined, the one command to run later.
function setupLaya(library) {
    const ctl = library ? path.join(library, 'skills', 'addons', 'system1-prefilter.laya-ctl.js') : '';
    if (!ctl || !fs.existsSync(ctl))
        return { ok: false, note: 'laya-ctl.js was not found in the kit folder' };
    const run = (a) => childProcess.spawnSync(process.execPath, [ctl, a], { stdio: 'inherit', timeout: 1800000 }).status;
    const ok = run('setup') === 0 && run('start') === 0 && run('health') === 0;
    return { ok, note: ok ? 'Laya is set up and answering' : `Laya setup did not finish. Run: node "${ctl}" setup, then start, then health` };
}
function envHas(name) {
    if (process.env[name])
        return true;
    try {
        return new RegExp(`^${name}=\\s*\\S`, 'm').test(fs.readFileSync(path.join(kitFolder(), '.env'), 'utf8'));
    }
    catch {
        return false;
    }
}
// Appends NAME=value to ~/.ai-dev-kit/.env without touching any other line.
function writeEnvKey(name, value) {
    const file = path.join(kitFolder(), '.env');
    const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, cur + (cur && !cur.endsWith('\n') ? '\n' : '') + `${name}=${value}\n`);
    return file;
}
// Installs one mod of the kit's marketplace (add the marketplace, re-point it when another kit copy owns it, install, then confirm settings.json names it).
function ensureMod(name, scope, cwd, library, isEnabled) {
    if (isEnabled())
        return { state: 'enabled' };
    const market = path.join(library || '<ai-dev-kit>', 'mods');
    const manual = `claude plugin marketplace add "${market}" then claude plugin install ${name}@ai-dev-kit-mods --scope ${scope}`;
    if (!claudeBin())
        return { state: 'failed', warning: `the ${name} mod was NOT installed: the claude command was not found on PATH or in the VS Code extension. In a shell where claude works, run: ${manual}` };
    const add = runClaude(['plugin', 'marketplace', 'add', market], cwd);
    const addText = String(add.stderr || add.stdout || '');
    if (add.status !== 0 && !/already/i.test(addText))
        return { state: 'failed', warning: `could not add the mods marketplace (${(add.error?.message || addText || 'unknown error').trim().split('\n')[0]}). Run: ${manual}` };
    if (add.status !== 0) {
        // "already registered" can mean ANOTHER copy of the kit (a different project's clone). Point it at this one when the list does not show this path.
        const list = runClaude(['plugin', 'marketplace', 'list'], cwd);
        const shown = String(list.stdout || '') + String(list.stderr || '');
        if (list.status === 0 && !shown.replace(/\\/g, '/').toLowerCase().includes(market.replace(/\\/g, '/').toLowerCase())) {
            runClaude(['plugin', 'marketplace', 'remove', 'ai-dev-kit-mods'], cwd);
            const again = runClaude(['plugin', 'marketplace', 'add', market], cwd);
            if (again.status !== 0)
                return { state: 'failed', warning: `the mods marketplace is registered from another kit copy and could not be re-pointed to ${market} (${String(again.stderr || again.stdout || 'unknown error').trim().split('\n')[0]}). Run: ${manual}` };
        }
    }
    const inst = runClaude(['plugin', 'install', `${name}@ai-dev-kit-mods`, '--scope', scope], cwd);
    if (inst.status !== 0 && !/already/i.test(String(inst.stderr || inst.stdout || '')))
        return { state: 'failed', warning: `could not install the ${name} mod (${String(inst.error?.message || inst.stderr || inst.stdout || 'unknown error').trim().split('\n')[0]}). Run: ${manual}` };
    if (!isEnabled())
        return { state: 'failed', warning: `the ${name} mod is not enabled in settings.json after the install. Run: ${manual}` };
    return { state: 'installed' };
}
// A mod that only works with a same-named skill (its script does the work): project scope, opt-in, refuses 'on' without the skill.
function skillPairedMod(name, root, library, installed, want) {
    const r = { enabled: false, skill: installed.includes(name) };
    if (want === 'on') {
        r.action = 'install';
        if (!r.skill) {
            r.ok = false;
            r.error = `the ${name} skill is not installed here (install it first: install-kit install --skills ${name}), so the mod would do nothing`;
        }
        else {
            const m = ensureMod(name, 'project', root, library, () => modScope(name, root) !== undefined);
            r.ok = m.state !== 'failed';
            if (m.warning)
                r.error = m.warning;
        }
    }
    else if (want === 'off') {
        r.action = 'uninstall';
        const out = spawnClaude(['plugin', 'uninstall', `${name}@ai-dev-kit-mods`, '--scope', 'project'], root);
        r.ok = out.status === 0;
        if (!r.ok)
            r.error = String(out.error?.message || out.stderr || out.stdout || 'claude plugin uninstall failed').trim().split('\n')[0];
    }
    r.enabled = modScope(name, root) !== undefined;
    if (r.enabled && !r.skill)
        r.warning = `the ${name} mod is enabled but the ${name} skill is not installed, so it does nothing (the built-in tool runs as normal). Install the skill.`;
    return r;
}
// The web-digest mod answers WebFetch with a short digest. Needs Obscura to do anything; says so when it is missing.
function webDigestMod(root, library, installed, want) {
    const r = skillPairedMod('web-digest', root, library, installed, want);
    if (r.enabled) {
        const o = ext.findRef('obscura');
        if (!o || !ext.detect(o).present)
            r.tools = 'Obscura is not installed, so every fetch falls through to Claude (install: node install-kit.cli.js install --external obscura).';
    }
    return r;
}
// The web-search mod answers WebSearch with a compact hit list from the free router's /v1/search. Needs the router key; says so when it is missing.
function webSearchMod(root, library, installed, want) {
    const r = skillPairedMod('web-search', root, library, installed, want);
    if (r.enabled && !unifiedKeySet())
        r.tools = 'No UNIFIED_API_KEY (shell or ~/.ai-dev-kit/.env), so every search falls through to Claude.';
    return r;
}
let modTableCache;
function modTable() { return (modTableCache ??= modsLib.loadModTable(__dirname)); }
function layaReady() { return fs.existsSync(path.join(process.env.LAYA_HOME || path.join(kitFolder(), 'laya'), 'venv')); }
function modCtx(root, skills, standards, contextCode, declined = [], layaPlanned = false) {
    return {
        skills: new Set(skills),
        standards,
        marker: !!contextCode && !/^\W*none\W*$/i.test(contextCode),
        hasFile: (rel) => fs.existsSync(path.join(root, rel)),
        enabled: (name) => modScope(name, root) !== undefined,
        declined: new Set(declined),
        ready: (what) => what === 'laya' && (layaReady() || layaPlanned),
    };
}
function manifestModCtx(root, manifest) {
    return modCtx(root, Object.keys(manifest.skills), manifest.standards, manifest.contextCode, manifest.mods?.declined);
}
// A mod named in --mods sets the flag that already owns it (usage, batch, image-fit, web-digest, web-search), so each keeps its own checks and result.
function applyModFlags(args, names, table) {
    for (const n of names) {
        const flag = table[n]?.flag;
        if (flag === 'imageFit')
            args.imageFit = true;
        else if (flag === 'batch')
            args.batch ??= 'on';
        else if (flag === 'usage')
            args.usage ??= 'on';
        else if (flag === 'webDigest')
            args.webDigest ??= 'on';
        else if (flag === 'webSearch')
            args.webSearch ??= 'on';
    }
}
// Runs before any file is written: names the mods to install, pulls in the skills a named mod needs, and refuses an unknown name.
function planMods(args, manifest, catalog, allowPull = true) {
    if (args.mods === undefined)
        return undefined;
    const req = modsLib.parseModsFlag(args.mods);
    if (req.kind === 'none')
        return undefined;
    if (args.tool !== 'claude')
        throw new Error('--mods installs Claude Code mods; this install targets ' + args.tool);
    const table = modTable();
    const picked = args.skills.map((s) => parseSkillToken(s).name);
    const ctx = modCtx(args.root, [...picked, ...Object.keys(manifest.skills)], !!args.standards || manifest.standards, args.contextCode || manifest.contextCode);
    const res = modsLib.resolveRequest(table, req, ctx, (s) => allowPull && !!catalog[s]);
    if (res.unknown.length)
        throw new Error(`unknown mod ${res.unknown.join(', ')} (known: ${Object.keys(table).join(', ')})`);
    for (const s of res.pull)
        args.skills.push(s);
    if (res.pull.length)
        console.error(`mods: also installing the skill${res.pull.length > 1 ? 's' : ''} ${res.pull.join(', ')} so the mod${res.pull.length > 1 ? 's do' : ' does'} something`);
    applyModFlags(args, res.names, table);
    return { req, res };
}
// After the skills are in: install every named mod that has no flag of its own, only when what it needs is really there.
function installPlannedMods(args, manifest, plan) {
    const out = { requested: args.mods, installed: [], viaFlag: [], failed: [], skipped: plan ? [...plan.res.skipped] : [], pulled: plan ? plan.res.pull : [], offers: [], gaps: [] };
    if (!plan)
        return out;
    const table = modTable();
    const scope = args.modsScope || 'project';
    const ctx = modCtx(args.root, Object.keys(manifest.skills), manifest.standards || !!args.standards, args.contextCode || manifest.contextCode);
    for (const name of plan.res.names) {
        const spec = table[name];
        if (spec.flag) {
            out.viaFlag.push(name);
            continue;
        }
        const why = modsLib.unmetNeeds(spec, ctx);
        const wait = modsLib.notReady(spec, ctx);
        if (why.length || wait) {
            out.skipped.push({ name, reason: [...why, ...(wait ? [wait] : [])].join('; ') });
            continue;
        }
        const m = ensureMod(name, scope, scope === 'user' ? os.homedir() : args.root, args.library, () => modScope(name, args.root) !== undefined);
        if (m.state === 'failed')
            out.failed.push({ name, warning: m.warning || 'install failed' });
        else
            out.installed.push({ name, state: m.state, scope: modScope(name, args.root) || scope });
    }
    return out;
}
// What is still open once everything is written: mods that pair with an installed skill but are not enabled, and enabled mods whose skill is gone.
function reportMods(res, root, manifest, args) {
    if (args.tool !== 'claude' && manifest.tool !== 'claude')
        return;
    const table = modTable();
    const ctx = manifestModCtx(root, manifest);
    for (const d of args.modsDeclined || [])
        ctx.declined.add(d);
    res.offers = modsLib.hintList(table, ctx, UNIVERSAL_SKILLS);
    res.gaps = modsLib.gaps(table, ctx);
    for (const f of res.failed)
        console.error(`mod ${f.name} NOT installed: ${f.warning}`);
    for (const s of res.skipped)
        console.error(`mod ${s.name} skipped: ${s.reason}`);
    if (res.offers.length)
        console.error(`Mods that pair with what is installed here: ${res.offers.join(', ')}. Install them with: node install-kit.cli.js mods --root "${root}" --mods ${res.offers.join(',')}  (or --mods recommended)`);
    for (const g of res.gaps)
        console.error(`mod ${g.name} is enabled but cannot work here: ${g.reason}`);
}
function recordMods(manifest, res, args) {
    const names = [...res.installed.map((m) => m.name), ...res.viaFlag];
    const scopes = Object.fromEntries(names.map((n) => [n, modScope(n, args.root)]).filter(([, s]) => s !== undefined));
    const declined = [...new Set([...(manifest.mods?.declined || []), ...(args.modsDeclined || [])])].filter((n) => !names.includes(n));
    if (Object.keys(scopes).length || declined.length || manifest.mods)
        manifest.mods = { installed: { ...(manifest.mods?.installed || {}), ...scopes }, declined };
}
// The `mods` command: installs mods for a project that is already installed, with the same needs checks as the install step.
function doMods(args) {
    const manifest = (0, skill_scope_move_1.readManifest)(args.root);
    args.tool = args.tool || manifest.tool || 'claude';
    const plan = planMods(args, manifest, {}, false);
    const res = installPlannedMods(args, manifest, plan);
    const skills = Object.keys(manifest.skills);
    const flagged = {};
    for (const n of res.viaFlag) {
        const f = modTable()[n].flag;
        if (f === 'batch')
            flagged[n] = batchMod(args.root, args.library, skills.includes('session-budget'), 'on');
        else if (f === 'webDigest')
            flagged[n] = webDigestMod(args.root, args.library, skills, 'on');
        else if (f === 'webSearch')
            flagged[n] = webSearchMod(args.root, args.library, skills, 'on');
        else if (f === 'usage')
            flagged[n] = ensureUsageMod(args.library);
        else if (f === 'imageFit')
            flagged[n] = ensureMod('image-fit', 'project', args.root, args.library, () => modScope('image-fit', args.root) !== undefined);
    }
    recordMods(manifest, res, args);
    (0, skill_scope_move_1.writeManifest)(args.root, manifest);
    reportMods(res, args.root, manifest, args);
    return { ...res, flagged };
}
// The scripts' rule: AI_DEV_KIT_HOME IS the kit folder (default ~/.ai-dev-kit).
const kitFolder = () => process.env.AI_DEV_KIT_HOME || path.join(os.homedir(), '.ai-dev-kit');
function unifiedKeySet() {
    if (process.env.UNIFIED_API_KEY)
        return true;
    try {
        return /^UNIFIED_API_KEY=\s*\S/m.test(fs.readFileSync(path.join(kitFolder(), '.env'), 'utf8'));
    }
    catch {
        return false;
    }
}
function setWebSearchSift(v) {
    const file = path.join(kitFolder(), 'web-search.json');
    let cur = {};
    try {
        cur = JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    catch { /* none yet */ }
    cur.sift = v;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
    const r = { file, sift: v };
    if (v === 'router' && !unifiedKeySet())
        r.warning = 'the router sifter needs UNIFIED_API_KEY (shell or ~/.ai-dev-kit/.env); without it searches use the sentence scoring.';
    return r;
}
// The on/off switch for feature-usage tracking, written to the file the mod and session-budget/usage.js read:
// <home>/.ai-dev-kit/usage/config.json (AI_DEV_KIT_HOME replaces the home folder, for tests). Only the keys given change.
function setUsageTracking(track, notify) {
    if (track === undefined && notify === undefined)
        return undefined;
    const file = path.join(process.env.AI_DEV_KIT_HOME || os.homedir(), '.ai-dev-kit', 'usage', 'config.json');
    const cur = { track: true, notify: true };
    try {
        const j = JSON.parse(fs.readFileSync(file, 'utf8'));
        cur.track = j.track !== false;
        cur.notify = j.notify !== false;
    }
    catch { /* no config yet: the defaults */ }
    if (track !== undefined)
        cur.track = track === 'on';
    if (notify !== undefined)
        cur.notify = notify === 'on';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
    return { file, ...cur };
}
// `probe`: every fact the install conversation needs, found by script so the model asks instead of investigates.
// Read-only. Output is JSON: tool evidence with the routed paths, stack signals with their evidence, the script
// standard the project points to, three fresh context-code candidates, and whether a manifest already exists.
function doProbe(args) {
    const root = args.root;
    const evidence = detectToolEvidence(root);
    const tools = Object.keys(evidence).map((t) => ({ tool: t, evidence: evidence[t], skillRoot: ROOTS[t].skills, protocolFile: t === 'claude' ? 'CLAUDE.md' : 'AGENTS.md' }));
    const pkg = readJsonSafe(path.join(root, 'package.json'));
    const looksTs = fs.existsSync(path.join(root, 'tsconfig.json')) || hasDependency(pkg, 'typescript');
    const pool = 'abcdefghjkmnpqrstuvwxyz';
    const digits = '23456789';
    const pick = (s) => s[Math.floor(Math.random() * s.length)];
    const codes = new Set();
    while (codes.size < 3) {
        const len = 2 + Math.floor(Math.random() * 3);
        const c = [pick(pool).toUpperCase(), pick(digits)];
        while (c.length < len)
            c.push((Math.random() < 0.5 ? pick(pool) : pick(digits)).toUpperCase());
        codes.add(c.join(''));
    }
    const pairsFile = path.join(args.library ?? path.resolve(__dirname, '..', '..'), 'skills', 'meta', 'install-kit.pairs.json');
    const pairs = fs.existsSync(pairsFile) ? readJsonSafe(pairsFile) ?? {} : {};
    const picked = new Set(args.skills);
    const alsoConsider = [];
    for (const n of picked)
        for (const [partner, why] of pairs[n] ?? [])
            if (!picked.has(partner))
                alsoConsider.push(`${n} + ${partner}: ${why}`);
    const first = (tools[0]?.tool ?? args.tool);
    return {
        root,
        tools,
        toolNote: tools.length === 1 ? 'one tool found: confirm it' : tools.length ? 'several tools found: ask which' : 'none found: ask',
        stackSignals: detectStackSignals(root, first),
        scriptStandard: looksTs ? 'ts' : 'js',
        contextCodes: [...codes],
        alsoConsider,
        installed: fs.existsSync(path.join(root, '.ai-dev-kit.json')),
    };
}
// Project files that belong to an installed skill: an empty handover.md for handover. project-context/ is never made at install (an existing project may already have its own folders):
// /ctx init creates it on request. Created only when missing and empty or template text only, so nothing is overwritten and nothing costs tokens.
function scaffoldProject(root, manifest, _library) {
    const made = [];
    if (manifest.skills['handover'] && !fs.existsSync(path.join(root, 'handover.md'))) {
        fs.writeFileSync(path.join(root, 'handover.md'), '');
        made.push('handover.md');
    }
    return made;
}
function doInstall(args) {
    if (args.signature !== undefined && !/^(none|off|no)$/i.test(args.signature))
        sig.normalizeAlias(args.signature); // a bad alias stops here, before anything is written
    const tool = ROOTS[args.tool];
    if (!tool)
        throw new Error(`--tool must be one of ${Object.keys(ROOTS).join('|')}`);
    const catalog = listSkills(args.library);
    const absSkillRoot = path.join(args.root, tool.skills);
    const manifest = (0, skill_scope_move_1.readManifest)(args.root);
    setStandardsPrefix(args.standards || manifest.standards ? standardsDirFor(tool.skills) : null);
    manifest.tool = args.tool;
    manifest.skillRoot = tool.skills;
    manifest.protocolFile = tool.protocol;
    const modPlan = planMods(args, manifest, catalog);
    const knownBefore = new Set([...Object.keys(manifest.skills), ...Object.keys(manifest.archived)]);
    const results = [];
    for (const token of args.skills || []) {
        const r = installOneSkill(args.library, absSkillRoot, catalog, token, {
            commentStyleLevel: args.commentStyleLevel,
            variantCtx: variantCtxFor(args.root, args.tool, args.ai, args.force),
        });
        results.push(r);
        if (!r.error) {
            manifest.skills[r.name] = { dir: catalog[r.name].dir, companions: r.companions };
            if (manifest.archived[r.name]) {
                fs.rmSync(path.join(archiveRootOf(args.root, manifest), r.name), { recursive: true, force: true });
                delete manifest.archived[r.name];
            }
        }
    }
    // Skills from an earlier install that this selection does not include: kept (default) or moved to archived-skills/ (restorable).
    let replacedSkills = [];
    if (args.existingSkills === 'replace' && args.skills?.length) {
        const wanted = new Set(args.skills.map((s) => parseSkillToken(s).name));
        const archiveRoot = archiveRootOf(args.root, manifest);
        for (const name of Object.keys(manifest.skills).filter((n) => !wanted.has(n))) {
            const src = path.join(absSkillRoot, name);
            const dest = path.join(archiveRoot, name);
            if (fs.existsSync(src)) {
                fs.mkdirSync(archiveRoot, { recursive: true });
                fs.rmSync(dest, { recursive: true, force: true });
                fs.renameSync(src, dest);
            }
            manifest.archived[name] = manifest.skills[name];
            delete manifest.skills[name];
            replacedSkills.push(name);
        }
        if (replacedSkills.length)
            console.error(`${replacedSkills.length} earlier skills not in this selection moved to ${path.relative(args.root, archiveRoot)}/ (restore with the unarchive command): ${replacedSkills.join(', ')}`);
    }
    if ((0, skill_scope_move_1.ensureShield)(absSkillRoot))
        results.push({ name: '(shield)', changed: true });
    // "Don't install default standards": the kit defaults are skipped entirely; the company folder is all there is.
    if (args.company && args.companyDefaults === 'drop')
        args.standards = false;
    let standardsResult = null;
    if (args.standards) {
        const activeStandards = (args.scriptStandard || args.activeStandardsKeys)
            ? { scriptStandard: args.scriptStandard, active: args.activeStandardsKeys ? new Set(args.activeStandardsKeys) : undefined }
            : undefined;
        standardsResult = installStandards(args.library, args.root, tool.protocol, {
            skillRoot: tool.skills,
            contextCode: args.contextCode,
            signature: args.signature,
            existing: args.existingProtocol,
            agentReady: args.agentReady,
            force: args.force,
            installedNames: new Set(Object.keys(manifest.skills)),
            activeStandards,
            omit: company.companyOmit(manifest.company),
        });
        manifest.standards = true;
    }
    if (standardsResult?.protocolFile)
        manifest.protocolFile = standardsResult.protocolFile; // the file actually written, so update refreshes the same one
    if (standardsResult?.ignoredProtocol)
        console.error(`warning: ${standardsResult.ignoredProtocol} is ignored by this project's .gitignore, so it will not be committed. Add an exception such as !${standardsResult.ignoredProtocol}`);
    if (args.commentStyleLevel)
        manifest.commentStyleLevel = args.commentStyleLevel;
    if (standardsResult?.replaced)
        console.error(standardsResult.replaced + ' replaced with the kit protocol (old copy saved as ' + standardsResult.replaced + '.bak)');
    if (standardsResult?.appended)
        console.error('kit protocol appended to existing ' + standardsResult.appended);
    if (standardsResult?.contextCodeFailed)
        console.error('warning: could not set the context code in ' + standardsResult.contextCodeFailed + '; add "| Context code | ' + args.contextCode + ' |" by hand');
    if (args.contextCode && !standardsResult?.contextCodeFailed)
        manifest.contextCode = args.contextCode;
    const scaffolded = scaffoldProject(args.root, manifest, args.library);
    {
        const toolDir = path.join(args.root, path.dirname(tool.skills));
        fs.mkdirSync(path.join(toolDir, archiveDirName(toolDir)), { recursive: true });
    }
    const commandsResult = args.noCommands ? undefined : syncCommands(args.root, manifest, args.library, { force: args.force, install: true });
    const hasScaffold = !!(manifest.skills['e2e-scaffold'] || manifest.archived['e2e-scaffold']);
    const e2eDrivers = writeE2eDrivers(args.root, args.e2eDriver, hasScaffold);
    if (e2eDrivers?.note)
        console.error('note: ' + e2eDrivers.note);
    const wantExternals = e2eDrivers?.file && e2eDrivers.drivers.includes('obscura') ? Array.from(new Set([...(args.external || []), 'obscura'])) : args.external;
    const externalsResult = syncExternals(wantExternals, false, args.force);
    manifest.lastSeen = latestChangelogDate(args.library) ?? manifest.lastSeen;
    (0, skill_scope_move_1.writeManifest)(args.root, manifest);
    const signatureResult = args.signature !== undefined && !/^(none|off|no)$/i.test(args.signature) ? sig.setSignature(args.root, args.signature) : undefined;
    const companyResult = args.company
        ? company.doCompanySync({ library: args.library, root: args.root, tool: args.tool, companyFrom: args.companyFrom, companyDefaults: args.companyDefaults })
        : undefined;
    const usageResult = setUsageTracking(args.usage, args.usageNotify);
    if (usageResult && usageResult.track) {
        const m = ensureUsageMod(args.library);
        usageResult.mod = m.state;
        if (m.warning) {
            usageResult.warning = m.warning;
            console.error(m.warning);
        }
        else if (m.state === 'installed')
            console.error('feature-usage mod installed; it starts logging in your next Claude Code session (or run /reload-plugins).');
    }
    if (usageResult?.warning && !usageResult.mod)
        console.error(usageResult.warning);
    // Editor extensions: the usage counter whenever tracking is on, the narrate buttons with the narrate skill. Skipped when no editor exists.
    const extWant = [...(usageResult?.track ? ['kit-status'] : []), ...(Object.keys(manifest.skills).includes('narrate') ? ['narrate-buttons'] : [])];
    if (extWant.length) {
        for (const e of installEditorExtensions(args.library, extWant))
            console.error(e.ok ? `editor extension ${e.name}: ${e.note}. Fully quit and reopen the editor to load it.` : `editor extension ${e.name} NOT installed: ${e.note}`);
    }
    if (args.laya) {
        const l = setupLaya(args.library);
        console.error(l.note);
    }
    else if (Object.keys(manifest.skills).includes('system1-prefilter') && !fs.existsSync(path.join(process.env.LAYA_HOME || path.join(kitFolder(), 'laya'), 'venv')))
        console.error('system1-prefilter is installed but Laya is not set up: prefilter calls fail and Claude reads the files itself (do not retry them). To enable it: node "' + path.join(args.library || '<ai-dev-kit>', 'skills', 'addons', 'system1-prefilter.laya-ctl.js') + '" setup');
    const unifiedUsed = Object.values(args.ai || {}).some((l) => l.includes('unified')) || ['web-search', 'web-digest'].some((n) => Object.keys(manifest.skills).includes(n));
    if (unifiedUsed) {
        if (!envHas('UNIFIED_API_KEY'))
            console.error('Unified API: UNIFIED_API_KEY is not set. Add it to ~/.ai-dev-kit/.env (or your shell); until then every call falls through to Claude.');
        if (!envHas('UNIFIED_API_BASE'))
            console.error('Unified API: UNIFIED_API_BASE is not set, so scripts use http://127.0.0.1:31415. If your router is elsewhere, add UNIFIED_API_BASE=<url> to ~/.ai-dev-kit/.env.');
    }
    const modsResult = installPlannedMods(args, manifest, modPlan);
    const batchPaired = Object.keys(manifest.skills).includes('session-budget');
    const batchResult = args.batch !== undefined || batchPaired ? batchMod(args.root, args.library, batchPaired, args.batch) : undefined;
    if (batchResult?.warning)
        console.error(batchResult.warning);
    // image-fit: opt-in at install, Claude Code only (a mod), and it needs the optimize-assets skill because fit.js lives there. There is no off switch here.
    let imageFitResult;
    if (args.imageFit) {
        if (!Object.keys(manifest.skills).includes('optimize-assets'))
            imageFitResult = { state: 'failed', warning: 'image-fit needs the optimize-assets skill (fit.js is part of it); install that skill, then run the install again with --image-fit.' };
        else
            imageFitResult = ensureMod('image-fit', 'project', args.root, args.library, () => modScope('image-fit', args.root) !== undefined);
        if (imageFitResult.warning)
            console.error(imageFitResult.warning);
    }
    const webDigestResult = args.webDigest !== undefined || Object.keys(manifest.skills).includes('web-digest') ? webDigestMod(args.root, args.library, Object.keys(manifest.skills), args.webDigest) : undefined;
    if (webDigestResult?.error)
        console.error('web-digest: ' + webDigestResult.error);
    if (webDigestResult?.warning)
        console.error(webDigestResult.warning);
    if (webDigestResult?.tools)
        console.error(webDigestResult.tools);
    const webSearchResult = args.webSearch !== undefined || Object.keys(manifest.skills).includes('web-search') ? webSearchMod(args.root, args.library, Object.keys(manifest.skills), args.webSearch) : undefined;
    if (webSearchResult?.error)
        console.error('web-search: ' + webSearchResult.error);
    if (webSearchResult?.warning)
        console.error(webSearchResult.warning);
    if (webSearchResult?.tools)
        console.error(webSearchResult.tools);
    const siftResult = args.webSearchSift ? setWebSearchSift(args.webSearchSift) : undefined;
    if (siftResult?.warning)
        console.error(siftResult.warning);
    // Outside-model choices live in one small file the scripts and mods read. Only written when a choice was made; delete a feature's
    // key (or the file) to go back to the default (Claude, or the free scan for the review). --force replaces an existing key.
    if (args.ai)
        writeAiBackends(args.root, args.ai, Object.keys(manifest.skills), args.force);
    // Nobody knows the first task yet, so a fresh install starts lean: the per-session archivable skills are archived now, the pinned ones stay.
    // /next <task>, /role, /archive restore <name> or a command that needs one brings it back. A skill the project already had (active or archived) keeps its state.
    let archivedNow;
    if (!args.keepActive) {
        const modKeep = new Set(modsLib.skillsNeededBy(modTable(), modPlan?.res.names || []));
        const fresh = results.filter((r) => !r.error && exports.ARCHIVABLE_SKILLS.includes(r.name) && !knownBefore.has(r.name) && !modKeep.has(r.name)).map((r) => r.name);
        if (fresh.length)
            archivedNow = (0, skill_scope_move_1.doArchive)({ root: args.root, skills: fresh, by: 'auto' }).archived;
    }
    const leaned = (0, skill_scope_move_1.readManifest)(args.root);
    leaned.lean = true;
    recordMods(leaned, modsResult, args);
    (0, skill_scope_move_1.writeManifest)(args.root, leaned);
    if (leaned.tool === 'claude')
        reportMods(modsResult, args.root, leaned, args);
    const keptOut = excludeKitFromGit(args.root, args.library);
    if (keptOut)
        console.error(`note: the kit is cloned inside the project; added ${keptOut} to .git/info/exclude so it stays out of git status. Move it outside the project when you can.`);
    ensureHelpHook(args.root, args.tool, Object.keys((0, skill_scope_move_1.readManifest)(args.root).skills), args.library);
    const verifyResult = verify({ root: args.root, tool: args.tool });
    return { scaffolded, archived: archivedNow, skills: results, standards: standardsResult, verify: verifyResult, commands: commandsResult, company: companyResult, signature: signatureResult, usage: usageResult, batch: batchResult, imageFit: imageFitResult, webDigest: webDigestResult, webSearch: webSearchResult, webSearchSift: siftResult, mods: modsResult, externals: externalsResult, e2eDrivers };
}
const NEWS_CAP = 12;
function parseChangelog(text) {
    const out = [];
    let date = '', kind = '';
    for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
        const d = /^##\s+(\d{4}-\d{2}-\d{2})\b/.exec(line);
        if (d) {
            date = d[1];
            kind = '';
            continue;
        }
        const k = /^###\s+(.+?)\s*$/.exec(line);
        if (k) {
            kind = k[1];
            continue;
        }
        const b = /^-\s+(.+)$/.exec(line);
        if (b && date) {
            const first = b[1].split(/(?<=[.!?])\s/)[0];
            out.push({ date, kind, headline: first.length > 160 ? first.slice(0, 157) + '...' : first });
        }
    }
    return out;
}
// since = the project's lastSeen. With none (first update after tracking began) the newest two dated sections count as new.
function whatsNew(library, since) {
    let text;
    try {
        text = fs.readFileSync(path.join(library, 'CHANGELOG.md'), 'utf8');
    }
    catch {
        return undefined;
    }
    const all = parseChangelog(text);
    if (!all.length)
        return undefined;
    const dates = [...new Set(all.map((e) => e.date))].sort().reverse();
    const picked = since ? all.filter((e) => e.date > since) : all.filter((e) => dates.slice(0, 2).includes(e.date));
    return { since: since ?? null, latest: dates[0], baseline: !since, entries: picked.slice(0, NEWS_CAP), more: Math.max(0, picked.length - NEWS_CAP) };
}
function latestChangelogDate(library) {
    try {
        return parseChangelog(fs.readFileSync(path.join(library, 'CHANGELOG.md'), 'utf8')).map((e) => e.date).sort().pop();
    }
    catch {
        return undefined;
    }
}
function doUpdate(args) {
    const manifest = (0, skill_scope_move_1.readManifest)(args.root);
    if (!manifest.tool)
        throw new Error('no install manifest found at ' + path.join(args.root, skill_scope_move_1.MANIFEST_NAME) + ' -- run install first');
    const tool = ROOTS[(args.tool || manifest.tool)];
    if (!tool)
        throw new Error(`--tool must be one of ${Object.keys(ROOTS).join('|')}`);
    const catalog = listSkills(args.library);
    const absSkillRoot = path.join(args.root, manifest.skillRoot);
    setStandardsPrefix(manifest.standards ? standardsDirFor(manifest.skillRoot) : null);
    const absArchiveRoot = archiveRootOf(args.root, manifest);
    const names = args.all || !args.skills?.length ? [...Object.keys(manifest.skills), ...Object.keys(manifest.archived)] : (args.skills || []);
    const results = [];
    const renamed = new Set(parseRenameLedger(args.library).map((r) => r.oldName));
    for (const token of names) {
        const { name } = parseSkillToken(token);
        if (!catalog[name] && renamed.has(name)) {
            if (![absSkillRoot, absArchiveRoot].some((d) => fs.existsSync(path.join(d, name)))) {
                delete manifest.skills[name];
                delete manifest.archived[name];
            }
            continue;
        }
        const archived = !manifest.skills[name] && !!manifest.archived[name];
        if (!manifest.skills[name] && !archived) {
            results.push({ name, error: 'not installed by this kit (not in manifest) -- skipped' });
            continue;
        }
        // An archived skill is refreshed where it sits; it stays archived.
        const r = installOneSkill(args.library, archived ? absArchiveRoot : absSkillRoot, catalog, token, {
            commentStyleLevel: args.commentStyleLevel || manifest.commentStyleLevel || undefined,
            variantCtx: variantCtxFor(args.root, manifest.tool, args.ai, args.force),
        });
        results.push(r);
        if (!r.error)
            (archived ? manifest.archived : manifest.skills)[r.name] = { dir: catalog[r.name].dir, companions: r.companions };
    }
    (0, skill_scope_move_1.ensureShield)(absSkillRoot);
    const migrations = applyRenameMigrations(args.library, args.root, manifest, args.applyMigrations);
    const omit = company.companyOmit(manifest.company);
    if (manifest.standards && args.contextCode) {
        installStandards(args.library, args.root, manifest.protocolFile, { contextCode: args.contextCode, omit, skillRoot: manifest.skillRoot });
    }
    else if (manifest.standards) {
        installStandards(args.library, args.root, manifest.protocolFile, { omit, skillRoot: manifest.skillRoot });
    }
    company.refreshCompany(args.root, manifest);
    if (args.contextCode)
        manifest.contextCode = args.contextCode;
    // update re-pins machine-wide tools that are present but behind the registry pin
    const externalsResult = syncExternals(args.external, true, args.force);
    const news = whatsNew(args.library, manifest.lastSeen);
    if (news)
        manifest.lastSeen = news.latest;
    (0, skill_scope_move_1.writeManifest)(args.root, manifest);
    // A newer kit can add hook blocks. Merge them only where the project already opted in to kit hooks.
    let hooksAdded = [];
    let hooksRetired = [];
    const core = manifest.tool === 'claude' ? coreHooksOrNull(args.library) : null;
    if (core && hasKitHooks(args.root, core)) {
        const merged = mergeHooks(args.root, core);
        hooksAdded = merged.added;
        hooksRetired = merged.retired;
    }
    hooksAdded = [...hooksAdded, ...ensureHelpHook(args.root, manifest.tool, Object.keys(manifest.skills), args.library)];
    const commandsResult = args.noCommands ? undefined : syncCommands(args.root, manifest, args.library, { force: args.force, install: false });
    (0, skill_scope_move_1.writeManifest)(args.root, manifest);
    // An install made before the lean start kept every archivable skill active. Archive them once; the lean flag stops later updates from undoing a restore.
    let archivedNow;
    if (!manifest.lean && !args.keepActive) {
        const active = Object.keys(manifest.skills).filter((n) => exports.ARCHIVABLE_SKILLS.includes(n));
        if (active.length)
            archivedNow = (0, skill_scope_move_1.doArchive)({ root: args.root, skills: active, by: 'auto' }).archived;
        const leaned = (0, skill_scope_move_1.readManifest)(args.root);
        leaned.lean = true;
        (0, skill_scope_move_1.writeManifest)(args.root, leaned);
    }
    const verifyResult = verify({ root: args.root, tool: manifest.tool });
    return { archived: archivedNow, skills: results, migrations, verify: verifyResult, hooksAdded, hooksRetired, commands: commandsResult, whatsNew: news, externals: externalsResult };
}
function parseRenameLedger(libraryRoot) {
    const p = path.join(libraryRoot, 'migrations', 'RENAMES.md');
    if (!fs.existsSync(p))
        return [];
    const body = fs.readFileSync(p, 'utf8');
    const rows = [];
    for (const line of body.split('\n')) {
        const m = /^\|\s*[\d-]+\s*\|\s*`?([\w.-]+)`?\s*\|\s*`?([\w.-]+)`?\s*\|/.exec(line);
        if (m)
            rows.push({ oldName: m[1], newName: m[2] });
    }
    return rows;
}
function applyRenameMigrations(libraryRoot, root, manifest, apply) {
    const ledger = parseRenameLedger(libraryRoot);
    const absSkillRoot = path.join(root, manifest.skillRoot);
    const pending = [];
    if (!fs.existsSync(absSkillRoot))
        return pending;
    const existing = fs.readdirSync(absSkillRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    const applySet = apply === 'all' ? null : new Set(apply || []);
    for (const { oldName, newName } of ledger) {
        if (!existing.includes(oldName))
            continue;
        const entry = { oldName, newName, applied: false };
        const shouldApply = apply === 'all' || (applySet && applySet.has(oldName));
        if (shouldApply) {
            const catalog = listSkills(libraryRoot);
            if (catalog[newName]) {
                const r = installOneSkill(libraryRoot, absSkillRoot, catalog, newName, {});
                manifest.skills[newName] = { dir: catalog[newName].dir, companions: r.companions || [] };
                const oldLearnings = path.join(absSkillRoot, oldName, 'learnings.md');
                if (fs.existsSync(oldLearnings)) {
                    const dest = path.join(absSkillRoot, newName, 'learnings.md');
                    if (fs.existsSync(dest))
                        fs.appendFileSync(dest, `\n## From ${oldName}\n` + fs.readFileSync(oldLearnings, 'utf8'));
                    else
                        copyRecursive(oldLearnings, dest);
                }
                fs.rmSync(path.join(absSkillRoot, oldName), { recursive: true, force: true });
                delete manifest.skills[oldName];
                entry.applied = true;
            }
        }
        pending.push(entry);
    }
    return pending;
}
function doUninstall(args) {
    const manifest = (0, skill_scope_move_1.readManifest)(args.root);
    if (!manifest.tool)
        return { removed: [], kept: [], note: 'no install manifest found -- nothing tracked to remove' };
    const absSkillRoot = path.join(args.root, manifest.skillRoot);
    const absArchiveRoot = archiveRootOf(args.root, manifest);
    const names = args.all ? [...Object.keys(manifest.skills), ...Object.keys(manifest.archived)] : (args.skills || []);
    const removed = [];
    const kept = [];
    for (const name of names) {
        if (manifest.skills[name]) {
            const dir = path.join(absSkillRoot, name);
            if (fs.existsSync(dir))
                fs.rmSync(dir, { recursive: true, force: true });
            delete manifest.skills[name];
            removed.push(`${manifest.skillRoot}/${name}`);
        }
        else if (manifest.archived[name]) {
            fs.rmSync(path.join(absArchiveRoot, name), { recursive: true, force: true });
            delete manifest.archived[name];
            removed.push(`${path.dirname(manifest.skillRoot)}/archived-skills/${name}`);
        }
        else {
            kept.push(`${name}: not tracked in manifest, left alone`);
        }
    }
    if (fs.existsSync(absArchiveRoot) && fs.readdirSync(absArchiveRoot).length === 0)
        fs.rmdirSync(absArchiveRoot);
    if ((args.all || names.includes('e2e-scaffold')) && fs.existsSync(path.join(args.root, ...E2E_DRIVER_FILE))) {
        fs.rmSync(path.join(args.root, ...E2E_DRIVER_FILE), { force: true });
        removed.push(E2E_DRIVER_FILE.join('/'));
    }
    if ((0, skill_scope_move_1.removeShieldIfUnneeded)(absSkillRoot))
        removed.push(`${manifest.skillRoot}/package.json (shield, no longer needed)`);
    const cmd = pruneCommands(args.root, manifest, !!args.all, args.library || (() => { try {
        return defaultLibraryGuess();
    }
    catch {
        return undefined;
    } })());
    removed.push(...cmd.removed);
    kept.push(...cmd.kept);
    const core = coreHooksOrNull(args.library);
    if (args.removeHooks && core) {
        const n = removeKitHooks(args.root, [...core, BACKENDS_HOOK]);
        if (n)
            removed.push(`.claude/settings.json (${n} kit hook${n === 1 ? '' : 's'})`);
    }
    else if (core && hasKitHooks(args.root, core)) {
        kept.push('.claude/settings.json kit hooks left in place (pass --remove-hooks to remove only the entries the kit added)');
    }
    if (args.removeStandards && manifest.standards) {
        // company/ holds the user's own files: never swept up with the kit's defaults.
        const dir = path.join(args.root, manifest.skillRoot ?? '', 'coding-standards');
        // the folder is also the coding-standards skill's own folder: keep SKILL.md and the skill's scripts, remove only the standards
        const keepNames = new Set([company.COMPANY_DIR, 'SKILL.md', 'package.json']);
        if (fs.existsSync(dir))
            for (const e of fs.readdirSync(dir))
                if (!keepNames.has(e))
                    fs.rmSync(path.join(dir, e), { recursive: true, force: true });
        if (fs.existsSync(dir) && !fs.readdirSync(dir).length)
            fs.rmdirSync(dir);
        removed.push('coding-standards/ (the kit defaults)');
        manifest.standards = false;
        kept.push(`${manifest.protocolFile} left in place -- it may carry project-specific edits; remove it by hand if no longer wanted`);
    }
    else if (manifest.standards) {
        kept.push('coding-standards/ left in place (pass --remove-standards to remove it)');
    }
    (0, skill_scope_move_1.writeManifest)(args.root, manifest);
    if (manifest.company && (args.all || args.removeStandards || args.purgeCompany)) {
        const c = company.doCompanyRemove({ root: args.root, library: args.library || (() => { try {
                return defaultLibraryGuess();
            }
            catch {
                return undefined;
            } })(), purge: args.purgeCompany, noRestore: !!args.removeStandards });
        removed.push(...c.removed);
        kept.push(...c.kept);
    }
    else if (manifest.company) {
        kept.push('company standards left in place (run `company remove` to take them out)');
    }
    if (args.all && (0, skill_scope_move_1.readManifest)(args.root).signature) {
        const r = sig.setSignature(args.root, 'none');
        removed.push(...r.notes);
    }
    return { removed, kept };
}
// Prompts run on a real terminal (stdin and stdout both a TTY). AI_DEV_KIT_INTERACTIVE=1 forces them on piped input so the whole
// flow can be tested by feeding answers; the answers still come one line per question, and a closed input means "press Enter".
function isInteractive() {
    return process.env.AI_DEV_KIT_INTERACTIVE === '1' || (!!process.stdout.isTTY && !!process.stdin.isTTY);
}
function defaultLibraryGuess() {
    // This compiled file lives at <library>/skills/meta/install-kit.cli.js.
    return path.resolve(__dirname, '..', '..');
}
function detectToolEvidence(root) {
    const out = {};
    const hasOpencode = fs.existsSync(path.join(root, '.opencode')) || fs.existsSync(path.join(root, 'opencode.json'));
    const hasClaude = fs.existsSync(path.join(root, '.claude')) || fs.existsSync(path.join(root, 'CLAUDE.md'));
    const hasAgentsDir = fs.existsSync(path.join(root, '.agents'));
    const hasAgentsFile = fs.existsSync(path.join(root, 'AGENTS.md'));
    if (hasOpencode)
        out.opencode = '.opencode/ or opencode.json found';
    if (hasClaude)
        out.claude = '.claude/ or CLAUDE.md found';
    const hasAntigravity = ['.agents/hooks.json', '.agents/rules', '.agent', 'GEMINI.md'].some((f) => fs.existsSync(path.join(root, f)));
    if (hasAntigravity)
        out.antigravity = 'GEMINI.md, .agent/ or Antigravity files in .agents/ found';
    else if (hasAgentsDir || (hasAgentsFile && !hasOpencode))
        out.codex = '.agents/ or a bare AGENTS.md found';
    return out;
}
function readJsonSafe(p) {
    try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
    catch {
        return null;
    }
}
function hasDependency(pkg, name) {
    if (!pkg)
        return false;
    return !!(pkg.dependencies?.[name] || pkg.devDependencies?.[name]);
}
function hasDependencyPrefix(pkg, prefix) {
    if (!pkg)
        return false;
    const names = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})];
    return names.some((n) => n.startsWith(prefix));
}
// Scans the target for skill-scope.md's conditional-pinned signals -- only the objective, file-based
// ones (a dependency, a config file, an existing folder). The model-lineup signals need a judgment
// call ("which model is this project driven by") and are deliberately left out here, same spirit as
// install-kit.md: cite the signal found, never pin on a guess.
function detectStackSignals(root, tool) {
    const out = [];
    const pkgPath = path.join(root, 'package.json');
    const pkg = fs.existsSync(pkgPath) ? readJsonSafe(pkgPath) : null;
    if (hasDependencyPrefix(pkg, 'strata'))
        out.push({ name: 'strata-css', evidence: 'a "strata*" package in package.json' });
    if (hasDependencyPrefix(pkg, '@triforge/'))
        out.push({ name: 'triforge', evidence: 'a "@triforge/*" package in package.json' });
    const hasShopifyToml = fs.existsSync(path.join(root, 'shopify.theme.toml'));
    const hasShopifyCli = fs.existsSync(path.join(root, '.shopifycli'));
    const hasShopifyDirs = fs.existsSync(path.join(root, 'sections')) && fs.existsSync(path.join(root, 'snippets'));
    if (hasShopifyToml || hasShopifyCli || hasShopifyDirs) {
        out.push({
            name: 'shopify-toolkit-install',
            evidence: hasShopifyToml ? 'shopify.theme.toml present' : hasShopifyCli ? '.shopifycli present' : 'sections/ and snippets/ present',
        });
    }
    if (fs.existsSync(path.join(root, 'memory-bank'))) {
        out.push({ name: 'memory-bank', evidence: 'memory-bank/ folder already present' });
    }
    if (tool === 'claude') {
        const settings = readJsonSafe(path.join(root, '.claude', 'settings.json'));
        if (settings && settings.hooks && Object.keys(settings.hooks).length) {
            out.push({ name: 'hooks-enforcement', evidence: '.claude/settings.json already has hooks configured' });
        }
    }
    return out;
}
const README_CATALOG_ROW_RE = /^\|\s*\[([\w.-]+)\]\([^)]*\)\s*\|(.+)\|\s*$/;
const MD_LINK_RE = /\[([^\]]+)\]\([^)]*\)/g;
// Pulls the one-line "Purpose" column straight out of skills/README.md's per-category tables (the
// same text install-kit.md's Pick mode quotes in Claude Code's AskUserQuestion options), so the
// terminal fallback's own menus can show what a skill is for instead of a bare name. Markdown links
// inside a purpose cell (e.g. a companion doc reference) are flattened to their link text -- a
// relative .md path means nothing printed in a terminal. Returns {} if the README is missing; the
// catalog still works, menus just fall back to a bare name.
function loadSkillPurposes(libraryRoot) {
    const p = path.join(libraryRoot, 'skills', 'README.md');
    const out = {};
    if (!fs.existsSync(p))
        return out;
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
        const m = README_CATALOG_ROW_RE.exec(line);
        if (!m)
            continue;
        out[m[1]] = m[2].trim().replace(MD_LINK_RE, '$1');
    }
    return out;
}
function truncate(s, max) {
    return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '…';
}
// A small, semantic palette instead of one undifferentiated dim/plain split -- each role gets its
// own color so the eye can tell them apart at a glance without reading every word. Respects the
// NO_COLOR convention (no-color.org) and, separately, whether this is really an interactive TTY --
// red() is also used in main()'s catch/usage path, which runs outside fillInteractive's own gate
// (a --json call, or any piped/non-interactive run, must never leak raw escape codes into output
// someone is scripting against). Never applied to the final `console.log(JSON.stringify(res, ...))`
// in main() regardless -- that output is for piping, and an escape code embedded in it would
// corrupt a `--json` caller's parse even when color is otherwise enabled.
const COLOR_ENABLED = !process.env.NO_COLOR && isInteractive();
// The question itself, on every ask* prompt -- the one constant anchor to orient on before reading
// a long list of choices.
function bold(s) {
    return COLOR_ENABLED ? `\x1b[1m${s}\x1b[22m` : s;
}
// Secondary, descriptive text that explains a choice rather than being one -- a skill's purpose, a
// category's skill count, "type numbers separated by commas" style instructions.
function dim(s) {
    return COLOR_ENABLED ? `\x1b[2m${s}\x1b[22m` : s;
}
// A running tally of what's already chosen (the category picker's "Selected so far" line) -- its
// own color so a cumulative-state line never reads as just another skill name or description.
function cyan(s) {
    return COLOR_ENABLED ? `\x1b[36m${s}\x1b[39m` : s;
}
// Something the tool found, matched, or assumed on the project's behalf -- a detected stack signal,
// the auto-assumed --root, detected-tool evidence. Positive, confirmatory information.
function green(s) {
    return COLOR_ENABLED ? `\x1b[32m${s}\x1b[39m` : s;
}
// A notice worth a second look without being an error -- a stack preset's known coding-standards
// gap, categories left unreviewed when picking finished early.
function yellow(s) {
    return COLOR_ENABLED ? `\x1b[33m${s}\x1b[39m` : s;
}
// Actual failures only (main()'s caught-error and usage lines) -- never used for anything the user
// chose on purpose, so red stays a reliable "something went wrong" signal.
function red(s) {
    return COLOR_ENABLED ? `\x1b[31m${s}\x1b[39m` : s;
}
function randomContextCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // skip I/O -- easily confused with 1/0
    return `${letters[Math.floor(Math.random() * letters.length)]}${Math.floor(Math.random() * 10)}`;
}
// A folder nobody actually means when they leave --root out: the filesystem root or the user's
// own home directory. Installing `.claude/skills/` straight into either would be a real mistake,
// so this is the one case the assume-first guess below refuses to make silently.
function isUnsafeAssumeTarget(dir) {
    const resolved = path.resolve(dir);
    if (resolved === path.parse(resolved).root)
        return true;
    try {
        if (resolved === path.resolve(require('node:os').homedir()))
            return true;
    }
    catch { /* no homedir -- not unsafe on that account */ }
    return false;
}
// The common pattern is cloning the kit directly inside the project you want it in (open a
// terminal in your project, `git clone` the kit right there) -- cwd is then the kit's own clone
// folder, one level below the real target. Assume that's what happened and use the parent folder
// with no question asked (printing what was assumed, so it's never silent); only fall back to
// asking when there's no such folder to assume (running from somewhere unrelated to the clone) or
// assuming would land on the filesystem root or the home directory.
async function resolveRoot() {
    const cwd = path.resolve(process.cwd());
    const libraryGuess = path.resolve(defaultLibraryGuess());
    if (cwd === libraryGuess) {
        const parent = path.dirname(cwd);
        if (!isUnsafeAssumeTarget(parent)) {
            console.log(green(`Target project: ${parent}`) + dim(`  (this kit is cloned inside that folder, so that's assumed to be your project -- pass --root to use a different one)`));
            return parent;
        }
    }
    return askText('Target project path', cwd);
}
// One shared readline interface for the whole run, opened on first use and closed once
// fillInteractive is done with it -- never left open, or the process would hang on exit.
let rl = null;
// Lines that arrive before a question is asked (piped input) wait here instead of being dropped.
const queuedLines = [];
let waiting = null;
let inputEnded = false;
function closeRl() { if (rl) {
    rl.close();
    rl = null;
} queuedLines.length = 0; waiting = null; inputEnded = false; }
// Going back: typing "<" at any prompt (or "b" / "back" at a menu or yes/no) undoes the current step and returns to the
// previous one that asked something. canGoBack is false on the first question, where there is nothing to return to.
class BackSignal extends Error {
}
let canGoBack = false;
let askCount = 0;
let backTipShown = false;
function goBackIfAsked(ans) {
    if (canGoBack && /^(b|back)$/i.test(ans.trim()))
        throw new BackSignal();
}
async function ask(question) {
    if (canGoBack && !backTipShown) {
        backTipShown = true;
        console.log(dim('Tip: type < at any prompt to go back one step.'));
    }
    for (;;) {
        const line = await rawAsk(question);
        askCount++;
        if (line.trim() !== '<')
            return line;
        if (canGoBack)
            throw new BackSignal();
        console.log(dim('This is the first step; there is nothing to go back to.'));
    }
}
function rawAsk(question) {
    if (!rl) {
        rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        rl.on('line', (l) => { if (waiting) {
            const w = waiting;
            waiting = null;
            if (!process.stdin.isTTY)
                process.stdout.write(l + '\n');
            w(l);
        }
        else
            queuedLines.push(l); });
        rl.on('close', () => { inputEnded = true; if (waiting) {
            const w = waiting;
            waiting = null;
            w('');
        } }); // input ended: take the default
    }
    if (queuedLines.length) {
        const l = queuedLines.shift();
        process.stdout.write(question + l + '\n');
        return Promise.resolve(l);
    }
    if (inputEnded) {
        process.stdout.write(question + '\n');
        return Promise.resolve('');
    } // nothing more to read: Enter, the default
    return new Promise((resolve) => { waiting = resolve; rl.setPrompt(question); rl.prompt(); });
}
// --yes: every question takes its default (the pre-selected, recommended answer) and nothing is asked.
let autoYes = false;
async function askText(message, initial) {
    if (autoYes)
        return initial;
    const ans = (await ask(`${bold(message)} [${initial}]: `)).trim();
    return ans || initial;
}
// ---- Arrow-key menus (a real terminal only; a pipe, --json or AI_DEV_KIT_NO_MENUS=1 keeps the numbered prompts) ----
// Every answer is remembered by its question: going back pre-selects it, and Right replays it (redo) until an earlier
// answer changes, which forgets the later ones. The log feeds the summary screen shown before anything is written.
let menuIOOverride = null; // a test drives the menus through a fake terminal
function setMenuIO(io) { menuIOOverride = io; }
const menuIO = () => menuIOOverride ?? { input: process.stdin, output: process.stdout, color: COLOR_ENABLED };
// Test hook: the prompt layer with the step runner, so a fake terminal can drive back, redo and the summary screen.
exports.__testApi = {
    runSteps: (args, steps) => { stepNo = 0; keysShown = false; memory.clear(); memOrder.length = 0; answerLog.length = 0; canGoBack = false; askCount = 0; return runSteps(args, steps); },
    askYesNo: (m, d) => askYesNo(m, d),
    askSelect: (m, c, i) => askSelect(m, c, i),
    askMultiselect: (m, c, o) => askMultiselect(m, c, o),
    askCompany: (a, ask) => askCompany(a, ask),
};
function useMenus() {
    if (menuIOOverride)
        return true;
    const i = process.stdin;
    return !!i.isTTY && !!process.stdout.isTTY && typeof i.setRawMode === 'function' && process.env.AI_DEV_KIT_NO_MENUS !== '1' && !process.env.AI_DEV_KIT_INTERACTIVE;
}
let stepNo = 0;
let stepTotal = 0;
let keysShown = false;
const memory = new Map();
const memOrder = [];
const answerLog = [];
const plain = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
function remember(q, vals, shown) {
    const prev = memory.get(q);
    const pos = memOrder.indexOf(q);
    if (prev && prev.join('\u0000') !== vals.join('\u0000') && pos >= 0) {
        for (const later of memOrder.slice(pos + 1))
            memory.delete(later);
        memOrder.length = pos + 1;
    }
    memory.set(q, vals);
    if (pos < 0)
        memOrder.push(q);
    const at = answerLog.findIndex((e) => e.q === q);
    const entry = { step: stepNo - 1, q: plain(q), a: shown };
    if (at >= 0)
        answerLog[at] = entry;
    else
        answerLog.push(entry);
}
async function menuPick(message, choices, multi, fallback) {
    closeRl(); // raw mode owns stdin while a menu is open
    if (!keysShown) {
        keysShown = true;
        console.log(dim('Keys: Up/Down move, Space ticks, Enter confirms, Left goes back (undo), Right replays an answer you went back over (redo), q quits. Nothing is written until the last screen.'));
    }
    const prev = memory.get(message);
    const initial = prev ? prev.map((v) => choices.findIndex((c) => c.value === v)).filter((x) => x >= 0) : fallback;
    const r = await select.runMenu(menuIO(), {
        header: `Step ${stepNo} of ${stepTotal}`, question: message, items: choices.map((c) => ({ title: c.title })),
        multi, initial, canBack: canGoBack, canRedo: !!prev,
    });
    askCount++;
    if (r.kind === 'back')
        throw new BackSignal();
    const vals = r.picked.map((i) => choices[i].value);
    remember(message, vals, r.picked.map((i) => plain(choices[i].title).split('  ')[0].split(' -- ')[0]).join(', ') || 'none');
    return vals;
}
async function askYesNo(message, initialYes) {
    if (autoYes)
        return initialYes;
    if (useMenus()) {
        const v = await menuPick(message, [{ title: 'Yes', value: 'yes' }, { title: 'No', value: 'no' }], false, [initialYes ? 0 : 1]);
        return v[0] === 'yes';
    }
    const ans = (await ask(`${bold(message)} (${initialYes ? 'Y/n' : 'y/N'}): `)).trim().toLowerCase();
    goBackIfAsked(ans);
    if (!ans)
        return initialYes;
    return ans.startsWith('y');
}
// A plain numbered menu -- "1) claude  2) opencode" -- typed instead of arrow-keyed, so it behaves
// the same in every terminal (PowerShell, cmd.exe, any SSH session) with no raw-mode surprises.
async function askSelect(message, choices, initialIndex) {
    if (autoYes)
        return choices[initialIndex].value;
    if (useMenus())
        return (await menuPick(message, choices, false, [initialIndex]))[0];
    console.log(bold(message));
    choices.forEach((c, i) => console.log(`  ${i + 1}) ${c.title}`));
    for (;;) {
        const ans = (await ask(`Type a number [${initialIndex + 1}]: `)).trim();
        goBackIfAsked(ans);
        if (!ans)
            return choices[initialIndex].value;
        const n = Number(ans);
        if (Number.isInteger(n) && n >= 1 && n <= choices.length)
            return choices[n - 1].value;
        console.log(`Please type a number from 1 to ${choices.length}, or press Enter for ${initialIndex + 1}.`);
    }
}
async function askMultiselect(message, choices, opts = {}) {
    const pre = (opts.initial || []).filter((v) => choices.some((c) => c.value === v));
    if (autoYes)
        return opts.defaultAll ? choices.map((c) => c.value) : pre;
    if (useMenus())
        return menuPick(message, choices, true, opts.defaultAll ? choices.map((_, i) => i) : pre.map((v) => choices.findIndex((c) => c.value === v)));
    console.log(bold(message));
    choices.forEach((c, i) => console.log(`  ${i + 1}) ${c.title}`));
    const defaultWord = opts.defaultAll ? 'all' : 'none';
    console.log(dim(`Type the numbers you want, separated by commas (example: 1,3,4), or "all"${opts.defaultAll ? ' or "none"' : ''}. Press Enter for ${defaultWord}.`));
    for (;;) {
        const ans = (await ask('Your choice: ')).trim().toLowerCase();
        goBackIfAsked(ans);
        if (!ans)
            return opts.defaultAll ? choices.map((c) => c.value) : pre;
        if (ans === 'all')
            return choices.map((c) => c.value);
        if (ans === 'none')
            return [];
        const nums = ans.split(',').map((s) => Number(s.trim()));
        if (nums.every((n) => Number.isInteger(n) && n >= 1 && n <= choices.length))
            return nums.map((n) => choices[n - 1].value);
        console.log(`Please type numbers from 1 to ${choices.length}, separated by commas, or "all".`);
    }
}
// Company standards questions: whether to add the folder, where its files come from, and what happens to the kit defaults.
async function askCompany(args, ask) {
    if (args.company === undefined && ask) {
        args.company = await askYesNo("Does this project follow your own company's standards (a design system, style guide, standards docs)? Yes adds a separate coding-standards/company/ folder for them", false);
    }
    if (!args.company && !(args.companyAction === 'sync' || (!ask && args.root)))
        return;
    args.company = true;
    const m = (0, skill_scope_move_1.readManifest)(args.root);
    const dir = company.companyDir(args.root);
    if (!args.companyFrom && !(fs.existsSync(dir) && company.scanCompany(dir).docs.length)) {
        const p = (await askText('Folder to copy your company standards from (blank: you will drop files into coding-standards/company/ yourself)', '')).trim();
        if (p)
            args.companyFrom = p;
    }
    if (!args.companyDefaults && !m.company) {
        console.log(dim('Auto-detect is a guess from file names, titles and headings; it never removes the accessibility, QA, git or versioning defaults, and "company remove" puts back anything it removed.'));
        args.companyDefaults = await askSelect("What about the default coding standards (the kit's own)?", [
            { title: `Install the default standards too ${dim('-- company rules win where they conflict')}`, value: 'keep' },
            { title: `Don't install the default standards ${dim('-- your company rules are the only standards')}`, value: 'drop' },
            { title: `Auto-detect ${dim('-- reads your files, drops only the defaults your company clearly replaces')}`, value: 'auto' },
        ], 0);
    }
}
// The project signature is the user's own choice: an alias that watermarks code written to the standards, or none.
async function askSignature(args) {
    let hint = '';
    const src = args.companyFrom ? path.resolve(args.companyFrom) : company.companyDir(args.root);
    const h = fs.existsSync(src) ? company.detectSignature(company.scanCompany(src).docs, src) : null;
    if (h)
        hint = ` Your company docs use "${h.alias}"; you can use it or pick another.`;
    console.log(dim('A signature is a short alias that watermarks the code you write to the standards: abc- classes and ids, data-abc- data attributes, Abc shared components. It applies to your own code only, never to packages or libraries.' + hint));
    for (;;) {
        const v = (await askText('Project signature (2 to 6 letters, or press Enter for none)', '')).trim();
        if (v === '') {
            args.signature = 'none';
            return;
        }
        try {
            sig.normalizeAlias(v);
            args.signature = v;
            return;
        }
        catch (e) {
            console.log(yellow(e.message));
        }
    }
}
// Feature-usage tracking is the user's own choice and never touches the project: it writes one small config file in the home folder.
// The kit's MCP servers registered at user level load their tool lists into every session of every project. Offer to move them to this
// project (the heavy files stay global). Removing the user-level entry affects other projects, so it is asked, never assumed.
async function askMcpScope(args) {
    if (args.mcpScope !== undefined || autoYes)
        return;
    let p;
    try {
        p = mcpscope.plan(args.root, args.library);
    }
    catch {
        return;
    }
    if (!p.toMove.length)
        return;
    console.log(dim(`These kit MCP servers are registered for every project on this machine, so each one adds its tool list to every session everywhere: ${p.toMove.join(', ')}. They can live in this project instead (${path.join(args.root, '.mcp.json')}); models and scripts stay in ~/.ai-dev-kit. Other projects that use them lose them until you run install there.`));
    args.mcpScope = (await askYesNo('Move them to this project and remove them from the global list?', true)) ? 'project' : 'off';
}
// The global list (a passive file, no tokens) offers what is available; the project gets only what is ticked here.
async function askMcpPick(args) {
    if (args.mcpServers !== undefined || autoYes)
        return;
    let names = [];
    try {
        names = mcpscope.plan(args.root, args.library).listed;
    }
    catch {
        return;
    }
    if (!names.length)
        return;
    const picked = await askMultiselect('MCP servers from your global list this project needs (none is fine):', names.map((n) => ({ title: n, value: n })), { defaultAll: false });
    if (picked.length)
        args.mcpServers = picked;
}
function mcpScopeRun(args, apply) {
    return mcpscope.migrate(args.root, args.library, { apply, remove: (name) => spawnClaude(['mcp', 'remove', name, '--scope', 'user'], args.root).status === 0 });
}
// Offered right after the skills are chosen, so a skill and the mod that enforces it are decided together. feature-usage and image-fit have their own questions.
async function askMods(args) {
    if (args.mods !== undefined || args.tool !== 'claude' || autoYes)
        return;
    const manifest = (0, skill_scope_move_1.readManifest)(args.root);
    const table = modTable();
    const have = args.skills.map((n) => parseSkillToken(n).name);
    const ctx = modCtx(args.root, [...have, ...Object.keys(manifest.skills)], !!args.standards || manifest.standards, args.contextCode || manifest.contextCode, manifest.mods?.declined, !!args.laya);
    const offer = modsLib.offerable(table, ctx).filter((n) => n !== 'feature-usage' && n !== 'image-fit');
    if (!offer.length)
        return;
    console.log(dim('Claude Code mods that pair with what you picked. A mod is code that runs on matching actions with your permissions, so none installs unless ticked. Enabled for this project only (use --mods-scope user for every project).'));
    const picked = await askMultiselect('Mods to install with them:', offer.map((n) => ({ title: n + ' ' + dim('-- ' + table[n].touches), value: n })), { initial: offer.filter((n) => table[n].auto) });
    args.mods = picked.length ? picked.join(',') : 'none';
    args.modsDeclined = offer.filter((n) => !picked.includes(n));
}
async function askUsage(args) {
    if (args.usage !== undefined || autoYes)
        return; // --yes alone is no request for tracking: it must not install the mod
    console.log(dim('Usage tracking: a script, not the AI (so it costs no tokens), writes one local line each time a skill loads, a slash command is typed or a kit script runs. Names only, never your prompts, files or code, and nothing leaves this machine. It needs the optional feature-usage mod (Claude Code only). See it with /kit-usage report; turn it off any time with /kit-usage off.'));
    args.usage = (await askYesNo('Keep track of which kit features get used?', true)) ? 'on' : 'off';
    if (args.usage === 'on' && args.usageNotify === undefined)
        args.usageNotify = (await askYesNo('Also show a one-line notice the first time each feature is used in a session? (terminal and Desktop only; in the VS Code panel use /kit-usage report)', true)) ? 'on' : 'off';
}
// External tools the kit links but never bundles (install-kit.external.json). Opt-in, default No, and --yes asks nothing: a download is never a default.
// Only tools that can be fetched on this machine and are not already there are offered.
// Only offered when the e2e-scaffold skill is part of this install. Two yes/no questions (both default No) so each browser is its own opt-in.
async function askE2eDriver(args, hasScaffold) {
    if (args.e2eDriver !== undefined || autoYes || !hasScaffold)
        return;
    console.log(dim('Playwright tests can run on Obscura (a small headless browser, no browser download, quick to start), on the project\'s own browser (Chrome), or on both: Obscura first, Chrome taking over when a test fails there. Each is optional.'));
    const o = await askYesNo('Run the Playwright suite on Obscura?', false);
    const c = await askYesNo('Run the Playwright suite on the project\'s own browser (Chrome)?', false);
    args.e2eDriver = o && c ? 'both' : o ? 'obscura' : c ? 'chrome' : 'none';
}
async function askExternals(args) {
    if (args.external !== undefined || autoYes)
        return;
    let offer = [];
    try {
        offer = ext.loadRegistry().filter((r) => r.optIn && r.fetch !== 'skill' && (!r.platform || r.platform === process.platform) && !ext.detect(r).present && !(r.id === 'obscura' && /obscura|both/.test(args.e2eDriver || '')));
    }
    catch {
        return;
    }
    const pick = [];
    for (const r of offer) {
        console.log(dim(`${r.name} (${r.licence}, ${r.repo}): installed once for the whole machine (skipped if it is already there), fetched from its authors, hash-checked, kept in ~/.ai-dev-kit/external/ and never bundled in this kit. Used for: ${r.usedBy.join(', ')}.`));
        if (r.licenceNote)
            console.log(dim(r.licenceNote));
        if (await askYesNo(`Fetch ${r.name} now?`, false))
            pick.push(r.id);
    }
    if (pick.length)
        args.external = pick;
}
// Which outside models may do a job so Claude spends fewer tokens. Tick any; scripts try them in a fixed order and Claude is the
// last step. --yes ticks nothing (no network, nothing leaves the machine), the same rule the old reviewer question had.
const AI_TITLES = {
    code: 'Free script scan -- no AI; runs on every edit of UI code and finds the hidden-state patterns',
    ollama: 'Ollama -- a model on this machine; nothing leaves it',
    kaggle: 'Kaggle GPU -- your own notebook over a tunnel (needs LOCAL_LLM_URL; the text leaves this machine, secrets masked)',
    unified: 'Unified API -- the free router (needs UNIFIED_API_KEY; the text leaves this machine, secrets masked; free tiers may keep inputs)',
};
async function askBackends(args, feature, intro, message, offer) {
    const wants = (s) => { const t = parseSkillToken(s); return t.name === AI_NEEDS[feature] && (feature !== 'image' || !t.only || t.only.has('image-gen')); };
    if (args.ai?.[feature] !== undefined || !args.skills.some(wants))
        return;
    if (autoYes)
        return;
    console.log(dim(intro));
    const picked = await askMultiselect(message, offer.map((b) => ({ title: AI_TITLES[b].replace(/ -- (.*)$/, (_m, d) => ` ${dim('-- ' + d)}`), value: b })));
    args.ai = { ...args.ai, [feature]: exports.AI_BACKENDS.filter((b) => picked.includes(b)) };
}
const askReviewer = (args) => askBackends(args, 'review', 'Hidden-state bugs: the free scan needs no model. Models can also read the files, so Claude spends no tokens on them; they are tried in the order listed, then Claude. Models other than Ollama send the file off this machine. With only models ticked, a model reads every edited UI file (slower). Nothing ticked: the free scan only.', 'Who reads your UI code for hidden-state bugs? (Space to tick, Enter to confirm)', ['code', 'ollama', 'kaggle', 'unified']);
const askGoldfish = (args) => askBackends(args, 'goldfish', 'Goldfish plan review: fresh reviewers read a plan before it runs. By default Claude does it itself. Tick models to run the five stages on them instead (free, slower); they are tried in the order listed, then Claude. The plan text leaves this machine for Kaggle and Unified.', 'Who runs the goldfish plan review? (Space to tick, Enter to confirm)', ['ollama', 'kaggle', 'unified']);
const askImageGen = (args) => askBackends(args, 'image', 'Image generation: a model makes your site images, not Claude, so no Claude tokens are spent. Only the Unified API makes images here; your prompt goes to it. Nothing ticked: a labelled placeholder instead of an image.', 'May the Unified API generate your site images? (Space to tick, Enter to confirm)', ['unified']);
const askCoding = (args) => askBackends(args, 'coding', 'Coding tasks from a finished plan: a model writes the files, Claude plans and reviews, so Claude spends far fewer tokens. Kaggle GPU: your own notebook, free about 30 hours a week, 5 minutes to start. Unified API: the free router from this machine, no setup beyond the key. Both are tried in that order, then Claude. The plan text leaves this machine, secrets masked. Nothing ticked: Claude writes the code.', 'Who writes the code for your plans? (Space to tick, Enter to confirm)', ['kaggle', 'unified']);
const askTests = (args) => askBackends(args, 'tests', 'Test runs: a script runs your tests and Claude sees only a short digest. A model can first condense a long failure digest (free, slower), but only for a log with 5 or fewer distinct errors, which is rare: the digest is already grouped by cause. The ticked ones are tried in the order listed, then Claude. Kaggle and Unified send the digest off this machine, secrets masked. Nothing ticked: Claude only.', 'Who condenses long test-failure digests? (Space to tick, Enter to confirm)', ['ollama', 'kaggle', 'unified']);
function printCompany(r) {
    console.error(bold(`Company standards: ${r.files} files (~${r.tokens} tokens), ${r.routes} routes imported, defaults: ${r.mode}`));
    if (r.findings) {
        for (const f of r.findings)
            console.error(`  ${f.drop ? yellow('drop') : green('keep')}  ${f.label.padEnd(24)} ${dim(f.reason)}`);
        for (const line of r.disclaimer || [])
            console.error(dim('  ' + line));
    }
    for (const n of r.notes)
        console.error(yellow('  note: ' + n));
}
const plainItems = (names) => names.map((n) => ({ value: n, title: n, skills: [n] }));
const OPT_GROUPS = [
    { key: 'stack', title: 'Stack skills', hint: 'frameworks and libraries (matches found in this project are pre-ticked)', items: plainItems(['strata-css', 'triforge', 'modern-web', 'shopify-toolkit-install']) },
    { key: 'standards', title: 'Coding standards', hint: 'the kit standards, comment style, your own company rules', items: [
            { value: 'std:default', title: "Coding standards -- the kit's standards system and its rules" },
            { value: 'std:comment', title: 'Comment style -- none, terse or descriptive', skills: ['comment-style'] },
            { value: 'std:company', title: 'Company standards -- your own design system or style guide' },
        ] },
    { key: 'audits', title: 'Audits and quality', hint: 'code, security, performance, UX, README', items: plainItems(['code-audit', 'security-audit', 'implicit-state-audit', 'perf-audit', 'ux-theory', 'ui-design', 'readme-writer', 'responsive-check']) },
    { key: 'testing', title: 'Testing and assets', hint: 'e2e scaffold, test runs, asset optimizer, image fit', items: [
            ...plainItems(['e2e-scaffold', 'test-run', 'optimize-assets']),
            { value: 'x:image-fit', title: 'Image fit -- every screenshot the AI reads is shrunk to the smallest size that keeps its text readable (fewer image tokens; ask for "full quality" to read the original)', skills: ['optimize-assets'] },
        ] },
    { key: 'git', title: 'Git and workflow helpers', hint: 'version bump, untrack, conflict resolver, role sessions', items: plainItems(['version-bump', 'untrack', 'resolve-conflicts', 'role-session']) },
    { key: 'memory', title: 'Memory', hint: 'memory bank, gardener, skill ablation', items: plainItems(['memory-bank', 'memory-gardener', 'skill-ablation']) },
    { key: 'addons', title: 'Add-ons', hint: 'blender, diagram, figma, narrate, personality, web search ...', items: plainItems(['blender', 'diagram', 'figma-code', 'invariants', 'log-db', 'narrate', 'personality', 'project-context', 'system1-prefilter', 'web-digest', 'web-search']) },
    { key: 'mcp', title: 'MCP and cloud', hint: 'MCP manager, Kaggle GPU', items: plainItems(['mcp-manager', 'kaggle']) },
    { key: 'models', title: 'Model guidance', hint: 'Claude, OpenCode, Claude Code hooks', items: [
            { value: 'claude', title: 'Claude -- fleet routing plus Fable 5.2, Opus 5.6, Sonnet 5.6, Haiku 5.5', skills: ['claude-all-models', 'fable-5-2', 'opus-5-6', 'sonnet-5-6', 'haiku-5-5'] },
            { value: 'opencode', title: 'OpenCode -- open-weight fleet routing', skills: ['opencode-all-models'] },
            { value: 'hooks', title: 'Claude Code hooks -- optional mechanical enforcement', skills: ['hooks-enforcement'] },
        ] },
    { key: 'helpers', title: 'Offload work to other models', hint: 'plan review, test digests, images, coding on Ollama / Kaggle / Unified', items: [
            { value: 'ai:review', title: 'Hidden-state review of UI code', skills: [AI_NEEDS.review] },
            { value: 'ai:goldfish', title: 'Goldfish plan review', skills: [AI_NEEDS.goldfish] },
            { value: 'ai:tests', title: 'Test-failure digests', skills: [AI_NEEDS.tests] },
            { value: 'ai:image', title: 'Site image generation', skills: [AI_NEEDS.image] },
            { value: 'ai:coding', title: 'Coding from a finished plan', skills: [AI_NEEDS.coding] },
        ] },
    { key: 'tools', title: 'Tracking and outside tools', hint: 'usage tracking, tools the kit links but never bundles', items: [
            { value: 'x:usage', title: 'Feature usage tracking -- names only, local, no tokens' },
            { value: 'x:external', title: 'Outside tools -- fetched once for the machine, never bundled' },
        ] },
    { key: 'authoring', title: 'Kit authoring', hint: 'skill, mod, command and CLI writers', items: plainItems(['skill-writer', 'mod-writer', 'command-writer', 'cli-writer', 'misfire-log', 'mod-setup']) },
];
let optInChosen = new Set();
let skillsFromFlag = false; // --skills named the skills: a ticked-group answer does not exist, so each skill's own follow-ups still apply
// The one place the opt-in questions are asked. Fills args.skills and the flags each ticked item implies.
async function askOptional(args) {
    skillsFromFlag = args.skills.length > 0;
    if (skillsFromFlag)
        return; // the caller named the skills with --skills
    const catalog = listSkills(args.library);
    const purposes = loadSkillPurposes(args.library);
    const detected = detectStackSignals(args.root, args.tool).filter((d) => catalog[d.name]);
    const chosen = new Set();
    const core = UNIVERSAL_SKILLS.filter((n) => catalog[n]);
    const skills = new Set(core);
    console.log(dim(`Core kit (always installed, not asked): ${core.join(', ')}`));
    if (detected.length) {
        console.log(green('Matched to this project:'));
        for (const d of detected) {
            const pu = purposes[d.name];
            console.log(pu ? `  ${d.name} ${dim(pu)}  ${green('(' + d.evidence + ')')}` : `  ${d.name} ${green('(' + d.evidence + ')')}`);
        }
        for (const d of detected)
            skills.add(d.name);
    }
    const groupKeys = await askMultiselect('Optional features (the core kit installs regardless; Enter alone adds nothing):', OPT_GROUPS.map((g) => ({ title: `${g.title}  ${dim('-- ' + g.hint)}`, value: g.key })), { initial: detected.length ? ['stack'] : [] });
    for (const g of OPT_GROUPS.filter((x) => groupKeys.includes(x.key))) {
        const items = g.items.filter((i) => !i.skills || i.skills.every((n) => catalog[n]));
        if (!items.length)
            continue;
        const picked = await askMultiselect(`${g.title}:`, items.map((i) => {
            const pu = i.skills && i.skills.length === 1 && i.title === i.value ? purposes[i.skills[0]] : '';
            return { title: pu ? `${i.title} ${dim('-- ' + truncate(pu, 80))}` : i.title, value: i.value };
        }), { initial: g.key === 'stack' ? detected.map((d) => d.name) : [] });
        if (g.key === 'stack')
            for (const d of detected)
                if (!picked.includes(d.name))
                    skills.delete(d.name); // unticked after detection
        for (const v of picked) {
            chosen.add(v);
            for (const n of items.find((i) => i.value === v)?.skills || [])
                skills.add(n);
        }
    }
    if (chosen.has('std:default')) {
        skills.add('coding-standards');
        args.standards = true;
    }
    else if (args.standards === undefined)
        args.standards = false;
    if (chosen.has('std:company'))
        args.company = true;
    if (chosen.has('x:image-fit'))
        args.imageFit = true;
    args.skills = [...skills];
    optInChosen = chosen;
}
const BLENDER_PLACES = ['C:/Program Files/Blender Foundation', '/Applications/Blender.app/Contents/MacOS/Blender', '/usr/bin/blender', '/snap/bin/blender'];
// The blender add-on needs the Blender program; one question only when it is not in a usual place and BLENDER_EXE is unset.
async function askBlender() {
    if (envHas('BLENDER_EXE') || BLENDER_PLACES.some((p) => fs.existsSync(p)))
        return;
    const exe = (await askText('Path to the Blender program (written to ~/.ai-dev-kit/.env as BLENDER_EXE; Enter skips, install Blender from blender.org first)', '')).trim();
    if (exe)
        console.log(dim('wrote BLENDER_EXE to ' + writeEnvKey('BLENDER_EXE', exe)));
}
// What an opted-in item still needs to know, asked only for ticked items. Plain defaults cover everything else.
async function askOptionalDetails(args) {
    const chosen = optInChosen;
    if (args.standards || args.company) {
        // The script standard follows the project; the context code and signature are asked after the company question.
        if (args.standards && !args.scriptStandard) {
            const pkg = readJsonSafe(path.join(args.root, 'package.json'));
            args.scriptStandard = fs.existsSync(path.join(args.root, 'tsconfig.json')) || hasDependency(pkg, 'typescript') ? 'ts' : 'js';
        }
    }
    if (args.company) {
        await askCompany(args, false);
        if (args.companyDefaults === 'drop')
            args.standards = false;
        else if (args.companyDefaults && args.standards === undefined)
            args.standards = true; // keep or auto: the kit defaults were chosen in the company question
    }
    if (args.standards || args.company) {
        // The context code and the signature are the user's own choice: Enter keeps the random code and no signature; --yes and flags skip the questions.
        if (!args.contextCode) {
            const suggestion = randomContextCode();
            args.contextCode = autoYes ? suggestion : (await askText('Context code, the 2-4 character tag that marks this project in AI replies (or "none")', suggestion)).trim() || suggestion;
        }
        if (args.signature === undefined) {
            if (autoYes)
                args.signature = 'none';
            else
                await askSignature(args);
        }
    }
    if (chosen.has('std:comment') && !args.commentStyleLevel) {
        args.commentStyleLevel = await askSelect('Comment style:', [
            { title: `none ${green('(recommended)')} ${dim('-- no comments except rule-mandated ones')}`, value: 'none' },
            { title: `terse ${dim('-- one short line, only when the why is non-obvious')}`, value: 'terse' },
            { title: `descriptive ${dim('-- up to 3 short plain-language lines for tricky parts')}`, value: 'descriptive' },
        ], 0);
    }
    if (chosen.has('ai:review') || skillsFromFlag)
        await askReviewer(args);
    if (chosen.has('ai:goldfish') || skillsFromFlag)
        await askGoldfish(args);
    if (chosen.has('ai:tests') || skillsFromFlag)
        await askTests(args);
    if (chosen.has('ai:image') || skillsFromFlag)
        await askImageGen(args);
    if (chosen.has('ai:coding') || skillsFromFlag)
        await askCoding(args);
    if (args.skills.some((n) => parseSkillToken(n).name === 'mcp-manager')) {
        await askMcpScope(args);
        await askMcpPick(args);
    }
    if (chosen.has('x:usage') || skillsFromFlag)
        await askUsage(args);
    if (args.skills.some((n) => parseSkillToken(n).name === 'system1-prefilter') && args.laya === undefined && !autoYes) {
        args.laya = await askYesNo('Set up Laya now (local ranking model for prefilter, about 2.2 GB, shared across projects)? Without it prefilter calls fail.', false);
    }
    if (!autoYes && (Object.values(args.ai || {}).some((l) => l.includes('unified')) || args.skills.some((n) => ['web-search', 'web-digest'].includes(parseSkillToken(n).name))) && !envHas('UNIFIED_API_BASE')) {
        const base = (await askText('Unified router base URL (written to ~/.ai-dev-kit/.env as UNIFIED_API_BASE; Enter keeps the default)', 'http://127.0.0.1:31415')).trim();
        if (base)
            console.log(dim('wrote UNIFIED_API_BASE to ' + writeEnvKey('UNIFIED_API_BASE', base)));
    }
    if (args.skills.some((n) => parseSkillToken(n).name === 'blender') && !autoYes)
        await askBlender();
    await askE2eDriver(args, args.skills.some((n) => parseSkillToken(n).name === 'e2e-scaffold') || !!(0, skill_scope_move_1.readManifest)(args.root).skills['e2e-scaffold']);
    if (chosen.has('x:external') || skillsFromFlag)
        await askExternals(args);
}
// Copy of the answers so far, so a step can be undone exactly (the arrays are copied, not shared).
function snapshotArgs(a) {
    return { ...a, skills: [...a.skills], activeStandardsKeys: a.activeStandardsKeys ? [...a.activeStandardsKeys] : undefined, ai: a.ai ? { ...a.ai } : undefined };
}
// Runs the questions one step at a time. A step that asked nothing (its answer came from a flag) is passed over in both
// directions; going back restores the answers exactly as they were before the step being returned to.
async function runSteps(args, steps) {
    const snaps = [];
    const asked = [];
    let i = 0;
    // Restores the answers exactly as they were before step j, and forgets the log lines from j on (they are asked again).
    const rewind = (j) => {
        for (const k of Object.keys(args))
            delete args[k];
        Object.assign(args, snaps[j]);
        asked.length = j;
        for (let k = answerLog.length - 1; k >= 0; k--)
            if (answerLog[k].step >= j)
                answerLog.splice(k, 1);
        i = j;
    };
    stepTotal = steps.length;
    for (;;) {
        while (i < steps.length) {
            snaps[i] = snapshotArgs(args);
            canGoBack = asked.slice(0, i).some(Boolean);
            stepNo = i + 1;
            const before = askCount;
            try {
                await steps[i]();
                asked[i] = askCount > before;
                i++;
            }
            catch (e) {
                if (!(e instanceof BackSignal))
                    throw e;
                let j = i - 1;
                while (j >= 0 && !asked[j])
                    j--;
                if (j < 0) {
                    i = 0;
                    continue;
                }
                rewind(j);
                console.log(dim('Back one step.'));
            }
        }
        // Summary screen: nothing has been written yet. Install, change one answer (its step is asked again, the other
        // answers stay pre-selected), or cancel.
        if (autoYes || !useMenus() || !answerLog.length)
            return;
        const io = menuIO();
        console.log(bold('\nYour answers:'));
        for (const e of answerLog)
            console.log(`  ${e.q}  ${cyan(e.a)}`);
        const what = await select.runMenu(io, { header: 'Review', question: 'Ready to write the files?', items: [{ title: 'Install' }, { title: 'Change an answer' }, { title: 'Cancel (nothing is written)' }], canBack: false, initial: [0] });
        const pick = what.kind === 'pick' ? what.picked[0] : 0;
        if (pick === 0)
            return;
        if (pick === 2)
            throw new select.QuitSignal('cancel');
        const which = await select.runMenu(io, { header: 'Review', question: 'Which answer?', items: answerLog.map((e) => ({ title: e.q.slice(0, 70), hint: e.a })), canBack: true, initial: [0] });
        if (which.kind === 'pick')
            rewind(answerLog[which.picked[0]].step);
    }
}
async function fillInteractive(cmd, args) {
    autoYes = !!args.yes;
    if (args.json || (!isInteractive() && !autoYes))
        return;
    canGoBack = false;
    askCount = 0;
    backTipShown = false;
    stepNo = 0;
    stepTotal = 0;
    keysShown = false;
    memory.clear();
    memOrder.length = 0;
    answerLog.length = 0;
    try {
        const steps = [];
        if (['list', 'install', 'update', 'merge-hooks', 'company', 'mcp-scope'].includes(cmd) && !args.library) {
            steps.push(async () => { if (!args.library)
                args.library = await askText('Path to the ai-dev-kit library', defaultLibraryGuess()); });
        }
        if (['install', 'update', 'uninstall', 'archive', 'unarchive', 'merge-hooks', 'company', 'signature', 'mcp-scope'].includes(cmd) && !args.root) {
            steps.push(async () => { if (!args.root)
                args.root = await resolveRoot(); });
        }
        if (cmd === 'company' && (args.companyAction || 'sync') === 'sync')
            steps.push(() => askCompany(args, false));
        if (cmd === 'install') {
            steps.push(async () => {
                if (args.tool)
                    return;
                const evidence = detectToolEvidence(args.root);
                const tools = Object.keys(ROOTS);
                const found = tools.filter((t) => evidence[t]);
                if (found.length === 1) {
                    args.tool = found[0];
                    console.log(dim(`Target tool: ${found[0]} (${evidence[found[0]]})`));
                    return;
                }
                const choices = tools.map((t) => ({ title: evidence[t] ? `${t}  ${green('— ' + evidence[t])}` : t, value: t }));
                args.tool = await askSelect('Target tool:', choices, found.length ? tools.indexOf(found[0]) : 0);
            });
            steps.push(() => askOptional(args));
            steps.push(() => askOptionalDetails(args));
            steps.push(() => askMods(args));
            // A clash with an earlier install or an existing protocol file is never a question: the safe choice is made and printed.
            steps.push(async () => {
                const wanted = new Set(args.skills.map((s) => parseSkillToken(s).name));
                const old = Object.keys((0, skill_scope_move_1.readManifest)(args.root).skills).filter((n) => !wanted.has(n));
                if (!args.existingSkills && old.length) {
                    args.existingSkills = 'keep';
                    console.log(dim(`${old.length} skills from an earlier install are not in this selection; they are kept (nothing removed).`));
                }
                if (!args.existingProtocol && (args.standards || args.company) && findExistingProtocols(args.root, ROOTS[args.tool]?.protocol || 'CLAUDE.md').length) {
                    args.existingProtocol = 'append';
                    console.log(dim('An existing protocol file is kept and the kit protocol is appended to it.'));
                }
            });
        }
        if (['update', 'uninstall', 'archive', 'unarchive'].includes(cmd) && !args.all && !args.skills.length) {
            steps.push(async () => {
                const manifest = (0, skill_scope_move_1.readManifest)(args.root);
                const pool = cmd === 'unarchive' ? manifest.archived : manifest.skills;
                const names = Object.keys(pool);
                if (!names.length) {
                    args.all = true;
                }
                else {
                    const scope = await askSelect(`Apply ${cmd} to:`, [
                        { title: 'All tracked skills', value: 'all' },
                        { title: 'Choose specific skills', value: 'pick' },
                    ], 0);
                    if (scope === 'all')
                        args.all = true;
                    else
                        args.skills = await askMultiselect(`Which skills to ${cmd}?`, names.map((n) => ({ title: n, value: n })));
                }
            });
        }
        await runSteps(args, steps);
    }
    catch (e) {
        if (!(e instanceof select.QuitSignal))
            throw e;
        console.log('\nCancelled. Nothing was written.');
        process.exit(130); // no fetch is open here, so exit() is safe
    }
    finally {
        closeRl();
    }
}
function parseArgs(argv) {
    const a = { skills: [] };
    for (let i = 1; i < argv.length; i++) {
        const k = argv[i];
        if (k === '--library')
            a.library = argv[++i];
        else if (k === '--root')
            a.root = argv[++i];
        else if (k === '--tool')
            a.tool = argv[++i];
        else if (k === '--skills')
            a.skills = argv[++i].split(',').filter(Boolean);
        else if (k === '--all')
            a.all = true;
        else if (k === '--standards')
            a.standards = true;
        else if (k === '--remove-standards')
            a.removeStandards = true;
        else if (k === '--remove-hooks')
            a.removeHooks = true;
        else if (k === '--no-commands')
            a.noCommands = true;
        else if (k === '--keep-active')
            a.keepActive = true;
        else if (k === '--yes' || k === '-y')
            a.yes = true;
        else if (k === '--reviewer') {
            const v = argv[++i];
            if (v !== 'auto' && v !== 'ollama' && v !== 'static') {
                console.error(red('error: --reviewer must be auto, ollama or static'));
                process.exit(2);
            }
            a.ai = { ...a.ai, review: v === 'static' ? ['code'] : ['code', 'ollama'] };
        } // legacy: auto used to try Gemini first
        else if (k === '--ai') {
            const v = parseAiFlag(argv[++i]);
            if (!v) {
                console.error(red('error: --ai must look like review=code+ollama, goldfish=unified, tests=ollama+unified, image=unified or coding=kaggle+unified (backends: code, ollama, kaggle, unified; none for an empty list)'));
                process.exit(2);
            }
            a.ai = { ...a.ai, [v.feature]: v.list };
        }
        else if (k === '--script-standard')
            a.scriptStandard = argv[++i];
        else if (k === '--active-standards') {
            const v = argv[++i];
            a.activeStandardsKeys = v === 'all' ? undefined : v === 'none' ? [] : v.split(',').filter(Boolean);
        }
        else if (k === '--comment-style-level')
            a.commentStyleLevel = argv[++i];
        else if (k === '--context-code')
            a.contextCode = argv[++i];
        else if (k === '--agent-ready')
            a.agentReady = true;
        else if (k === '--existing-skills') {
            const v = argv[++i];
            if (v !== 'replace' && v !== 'keep') {
                console.error(red('error: --existing-skills must be replace or keep'));
                process.exit(2);
            }
            a.existingSkills = v;
        }
        else if (k === '--existing-protocol') {
            const v = argv[++i];
            if (v !== 'replace' && v !== 'append' && v !== 'keep') {
                console.error(red('error: --existing-protocol must be replace, append or keep'));
                process.exit(2);
            }
            a.existingProtocol = v;
        }
        else if (k === '--apply-migrations') {
            const v = argv[++i];
            a.applyMigrations = v === 'all' ? 'all' : v.split(',').filter(Boolean);
        }
        else if (k === '--company')
            a.company = true;
        else if (k === '--company-from') {
            a.companyFrom = argv[++i];
            a.company = true;
        }
        else if (k === '--company-defaults') {
            const v = argv[++i];
            if (v !== 'keep' && v !== 'drop' && v !== 'auto') {
                console.error(red('error: --company-defaults must be keep, drop or auto'));
                process.exit(2);
            }
            a.companyDefaults = v;
            a.company = true;
        }
        else if (k === '--signature')
            a.signature = argv[++i];
        else if (k === '--usage' || k === '--usage-notify') {
            const v = argv[++i];
            if (v !== 'on' && v !== 'off') {
                console.error(red(`error: ${k} must be on or off`));
                process.exit(2);
            }
            if (k === '--usage')
                a.usage = v;
            else
                a.usageNotify = v;
        }
        else if (k === '--e2e-driver') {
            const v = argv[++i] || '';
            try {
                parseE2eDriver(v);
            }
            catch (e) {
                console.error(red('error: ' + e.message));
                process.exit(2);
            }
            a.e2eDriver = v;
        }
        else if (k === '--external')
            a.external = (argv[++i] || '').split(',').map((x) => x.trim()).filter(Boolean);
        else if (k === '--web-search-sift') {
            const v = argv[++i];
            if (v !== 'router' && v !== 'off') {
                console.error(red('error: --web-search-sift must be router or off'));
                process.exit(2);
            }
            a.webSearchSift = v;
        }
        else if (k === '--web-search') {
            const v = argv[++i];
            if (v !== 'on' && v !== 'off') {
                console.error(red('error: --web-search must be on or off'));
                process.exit(2);
            }
            a.webSearch = v;
        }
        else if (k === '--web-digest') {
            const v = argv[++i];
            if (v !== 'on' && v !== 'off') {
                console.error(red('error: --web-digest must be on or off'));
                process.exit(2);
            }
            a.webDigest = v;
        }
        else if (k === '--mcp-scope') {
            const v = argv[++i];
            if (v !== 'project' && v !== 'off') {
                console.error(red('error: --mcp-scope must be project or off'));
                process.exit(2);
            }
            a.mcpScope = v;
        }
        else if (k === '--apply')
            a.apply = true;
        else if (k === '--servers')
            a.mcpServers = String(argv[++i] || '').split(',').map((x) => x.trim()).filter(Boolean);
        else if (k === '--batch') {
            const v = argv[++i];
            if (v !== 'on' && v !== 'off') {
                console.error(red('error: --batch must be on or off'));
                process.exit(2);
            }
            a.batch = v;
        }
        else if (k === '--image-fit')
            a.imageFit = true;
        else if (k === '--mods')
            a.mods = argv[++i] || '';
        else if (k === '--mods-scope') {
            const v = argv[++i];
            if (v !== 'project' && v !== 'user') {
                console.error(red('error: --mods-scope must be project or user'));
                process.exit(2);
            }
            a.modsScope = v;
        }
        else if (k === '--purge-company' || k === '--purge')
            a.purgeCompany = true;
        else if (k === '--dry-run')
            a.dryRun = true;
        else if (k === '--force')
            a.force = true;
        else if (k === '--json')
            a.json = true;
        // An unknown flag used to be dropped silently, so a mistyped or unsupported one (--dry-run) ran the real install.
        else if (k.startsWith('-')) {
            console.error(red(`error: unknown option ${k}`));
            process.exit(2);
        }
    }
    return a;
}
async function main() {
    const cmd = process.argv[2];
    const args = parseArgs(process.argv);
    if (cmd === 'company' && process.argv[3] && !process.argv[3].startsWith('-'))
        args.companyAction = process.argv[3];
    if (cmd === 'signature') {
        args.signatureAction = process.argv[3];
        if (process.argv[4] && !process.argv[4].startsWith('-'))
            args.signature = process.argv[4];
    }
    let res;
    try {
        await fillInteractive(cmd, args);
        if (['uninstall', 'archive', 'unarchive'].includes(cmd) && !args.all && !args.skills.length) {
            console.error(red(`${cmd} needs --skills a,b or --all`));
            process.exit(2);
            return;
        }
        // A dry run that quietly became a real run is the worst failure here: only `company` implements --dry-run, so refuse it elsewhere.
        if (args.dryRun && cmd !== 'company' && cmd !== 'signature') {
            console.error(red('error: --dry-run is supported by the company and signature commands only'));
            process.exit(2);
            return;
        }
        if (cmd === 'company' && !args.root) {
            console.error(red('usage: install-kit.cli.js company <sync|remove|status> --root <target> [--company-from <folder>] [--company-defaults keep|drop|auto] [--force] [--dry-run] [--purge]'));
            process.exit(2);
            return;
        }
        if (cmd === 'signature') {
            const action = args.signatureAction;
            if (!args.root || !['set', 'remove', 'show'].includes(action || '') || (action === 'set' && !args.signature)) {
                console.error(red('usage: install-kit.cli.js signature <set <alias>|remove|show> --root <target> [--dry-run]'));
                process.exit(2);
                return;
            }
            if (action === 'show')
                res = sig.showSignature(args.root);
            else {
                res = sig.setSignature(args.root, action === 'remove' ? 'none' : args.signature, args.dryRun);
                if (!args.dryRun) {
                    const m = (0, skill_scope_move_1.readManifest)(args.root);
                    if (m.company) {
                        company.refreshCompany(args.root, m);
                        (0, skill_scope_move_1.writeManifest)(args.root, m);
                    }
                }
            }
        }
        else if (cmd === 'company') {
            const action = args.companyAction || 'sync';
            if (action === 'sync')
                res = company.doCompanySync({ library: args.library, root: args.root, tool: args.tool, companyFrom: args.companyFrom, companyDefaults: args.companyDefaults, dryRun: args.dryRun, force: args.force });
            else if (action === 'remove')
                res = company.doCompanyRemove({ library: args.library || (() => { try {
                        return defaultLibraryGuess();
                    }
                    catch {
                        return undefined;
                    } })(), root: args.root, purge: args.purgeCompany, dryRun: args.dryRun });
            else if (action === 'status')
                res = company.companyStatus(args.root);
            else {
                console.error(red('usage: install-kit.cli.js company <sync|remove|status> --root <target> [--company-from <folder>] [--company-defaults keep|drop|auto] [--purge]'));
                process.exit(2);
                return;
            }
            if (isInteractive() && !args.json && action === 'sync')
                printCompany(res);
        }
        else if (cmd === 'mods') {
            if (!args.root) {
                console.error(red('usage: install-kit.cli.js mods --root <target> [--library <kit>] [--mods recommended|all|a,b] [--mods-scope project|user] [--batch on|off] [--web-digest on|off] [--web-search on|off] [--web-search-sift router|off]'));
                process.exit(2);
                return;
            }
            if (args.mods !== undefined)
                res = { mods: doMods(args) };
            else
                res = { batch: batchMod(args.root, args.library, Object.keys((0, skill_scope_move_1.readManifest)(args.root).skills).includes('session-budget'), args.batch), webDigest: webDigestMod(args.root, args.library, Object.keys((0, skill_scope_move_1.readManifest)(args.root).skills), args.webDigest), webSearch: webSearchMod(args.root, args.library, Object.keys((0, skill_scope_move_1.readManifest)(args.root).skills), args.webSearch), webSearchSift: args.webSearchSift ? setWebSearchSift(args.webSearchSift) : undefined };
        }
        else if (cmd === 'list')
            res = listSkills(args.library);
        else if (cmd === 'mcp-scope')
            res = args.mcpServers ? mcpscope.register(args.root, args.library, args.mcpServers) : mcpScopeRun(args, !!args.apply);
        else if (cmd === 'probe')
            res = doProbe(args);
        else if (cmd === 'install') {
            res = doInstall(args);
            if (args.mcpScope === 'project')
                res.mcpScope = mcpScopeRun(args, true);
            if (args.mcpServers)
                res.mcpPicked = mcpscope.register(args.root, args.library, args.mcpServers);
        }
        else if (cmd === 'update') {
            res = doUpdate(args);
            if (args.mcpScope === 'project')
                res.mcpScope = mcpScopeRun(args, true);
            if (args.mcpServers)
                res.mcpPicked = mcpscope.register(args.root, args.library, args.mcpServers);
        }
        else if (cmd === 'archive')
            res = (0, skill_scope_move_1.doArchive)(args);
        else if (cmd === 'unarchive')
            res = (0, skill_scope_move_1.doUnarchive)(args);
        else if (cmd === 'uninstall')
            res = doUninstall(args);
        else if (cmd === 'merge-hooks')
            res = doMergeHooks(args);
        else {
            console.error(red('usage: install-kit.cli.js <list|probe|install|update|uninstall|archive|unarchive|merge-hooks|company|signature|mods|mcp-scope> [options]'));
            process.exit(2);
            return;
        }
    }
    catch (e) {
        console.error(red('error: ' + e.message));
        process.exit(1);
        return;
    }
    if (['uninstall', 'archive', 'update'].includes(cmd) && args.root && fs.existsSync(path.join(args.root, skill_scope_move_1.MANIFEST_NAME))) {
        const m = (0, skill_scope_move_1.readManifest)(args.root);
        const g = m.tool === 'claude' ? modsLib.gaps(modTable(), manifestModCtx(args.root, m)) : [];
        if (g.length) {
            res.modGaps = g;
            for (const x of g)
                console.error(`mod ${x.name} is enabled but cannot work now: ${x.reason}. Disable it with: claude plugin uninstall ${x.name}@ai-dev-kit-mods, or restore what it needs.`);
        }
    }
    console.log(JSON.stringify(res, null, 2));
    const vr = res.verify;
    const um = res.usage;
    if (um && um.mod === 'failed')
        console.error(red('feature-usage mod NOT installed (the commands to run by hand are in the message above).'));
    if (vr && !vr.ok) {
        // A skills-only install (no --standards) has no protocol file by choice, so that one finding is not an exit-code failure; every other fail is.
        const standardsAsked = !!res.standards;
        const hard = vr.findings.filter((x) => x.level === 'fail' && (x.check !== 'session-protocol' || standardsAsked));
        for (const f of hard)
            console.error(red(`verify FAILED ${f.check}: ${f.message}`));
        if (hard.length)
            process.exitCode = 1;
    }
    const ex = res.externals;
    if (ex && !ex.ok) {
        for (const f of ex.fetched.filter((x) => !x.ok))
            console.error(red(`external ${f.id} FAILED: ${f.error}`));
        process.exit(1);
    }
    if (ex)
        for (const f of ex.fetched.filter((x) => x.ok && x.already))
            console.error(`${f.id} is already installed on this machine (${f.path}); nothing to fetch`);
    if (ex)
        for (const c of ex.credits)
            console.error('credit: ' + c);
    if (ex)
        for (const f of ex.fetched.filter((x) => x.ok && x.note && !x.already))
            console.error(`next (${f.id}): ${f.note}`);
    if (um && um.mod === 'failed')
        process.exitCode = 1;
}
if (require.main === module)
    void main();
