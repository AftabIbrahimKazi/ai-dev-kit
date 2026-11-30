import type { ModuleGuide } from "@/types/module-guide";

export const COMMANDS_GUIDE: ModuleGuide = {
  slug: "commands",
  title: "Commands",
  line: "Slash commands you type to run a kit action.",
  intro: [
    {
      id: "script-first",
      kicker: "Chapter 1",
      title: "A script does the work, the model reads the result",
      line: "Most commands run a small script first, so the model summarizes a report instead of reading every file.",
      moreLabel: "How a command behaves",
      more: [
        "Every command file is marked so that only you can start it. The model never runs one on its own.",
        "Most commands need the skill that owns their script. A command whose skill is not installed has nothing to run.",
        "One command runs no script at all: /format sets the response shape. /eta reads the estimate plan-first recorded and a hook answers it with no model call, so it stays out of the chat.",
      ],
    },
  ],
  itemsKicker: "Shelf",
  items: [
    {
      id: "check",
      name: "Check your work",
      hl: "group:skills-commands",
      line: "Audits, commit checks and viewport checks before you hand work over.",
      rows: [
        { label: "/audit [kind]", hl: "name:audit", act: "does", text: "Audits the project. The first word picks the kind: code (the default, the standards), security (a map of routes, auth and secrets), state (hidden state machines), stale (memory notes naming deleted files), invariants (proves a rule can fail), modern (legacy web patterns) or plan (a fresh-context review of a plan). Only the kinds you installed are offered. Needs code-audit for the default kind." },
        { label: "/commit-check", hl: "name:commit-check", act: "does", text: "Mechanical check of the staged change before a commit. A BLOCK finding stops the summary there. Needs pre-commit." },
        { label: "/githooks", hl: "name:githooks", act: "does", text: "Shows whether the kit's git hooks for secrets, files and commit messages are installed. Installs only after an explicit yes. Needs pre-commit." },
        { label: "/test", act: "does", text: "Runs your tests first, then hands the model a verdict plus the failures grouped by cause instead of the raw log. Case words run only matching test files. Add --model none to skip any model call, or pick auto, local, kaggle, unified or claude. Needs test-run." },
        { label: "/perf", hl: "name:perf", act: "does", text: "Weighs a build's payload and ranks it by bytes: heavy chunks, images, fonts and blocking scripts. Needs perf-audit." },
        { label: "/e2e", hl: "name:e2e", act: "does", text: "Reports Playwright scaffold status, or inits the config, fixtures and a smoke test. Needs e2e-scaffold." },
        { label: "/responsive-check", hl: "name:responsive-check", act: "does", text: "A viewport plan or breakpoint report on the RULE 17 zones, with custom ranges, widths and --detect. Needs responsive-check." },
      ],
    },
    {
      id: "session",
      name: "Session and handover",
      hl: "group:skills-commands",
      line: "Stop a session cleanly and start the next one cold.",
      rows: [
        { label: "/pickup", hl: "name:pickup", act: "does", text: "Loads handover.md as the project state and only reads. Needs handover." },
        { label: "/wrap-up", hl: "name:wrap-up", act: "does", text: "Rewrites handover.md in place so the next session resumes cold. Needs handover." },
        { label: "/next", hl: "name:next", act: "does", text: "Queues the next task with tsk-note or starts it with tsk-start, archives the skills it does not need and records the moves in handover.md. With no mode word and task it moves nothing. Needs skill-scope." },
        { label: "/role", hl: "name:role", act: "does", text: "Picks a job role such as frontend, backend, SEO or DevOps and restores that role's archived skills; it names the standards files to read. With no argument it lists the twelve roles. Needs skill-scope." },
        { label: "/archive", hl: "name:archive", act: "does", text: "One command, three forms. /archive parks skills you do not need this session (no names: every archivable skill; a pinned skill stays), /archive restore brings them back (no names: all of them), /archive list shows the active and the parked skills as two sections (/archive active or /archive archived shows one); these list forms run without a model turn. Needs skill-scope." },
        { label: "/eta", hl: "name:eta", act: "does", text: "Shows the active task's recorded time estimate, time spent and left, and its checkpoint. A hook answers it from the estimate plan-first recorded: no model call, nothing added to the chat. Needs plan-first." },
      ],
    },
    {
      id: "files",
      name: "Files and versions",
      hl: "group:skills-commands",
      line: "Bump a version, shrink assets, settle a merge, hide a file.",
      rows: [
        { label: "/dupe", hl: "name:dupe", act: "does", text: "Copies a block marked in one file into other files, swapping per-file values. Add --dry-run to preview. Never edits the source file. Needs plan-first." },
        { label: "/version-bump", hl: "name:version-bump", act: "does", text: "Bumps a package.json version (major, feature, patch, alpha, beta, rc or release) and inserts the matching CHANGELOG.md entry. Needs version-bump." },
        { label: "/optimize-assets", hl: "name:optimize-assets", act: "does", text: "Scans for heavy assets, then converts, compresses or pre-compresses them. Originals are never touched. Needs optimize-assets." },
        { label: "/resolve-conflicts", hl: "name:resolve-conflicts", act: "does", text: "Lists the conflict set and role scope, then guides resolution by mode, pace and role. Needs resolve-conflicts." },
        { label: "/untrack", hl: "name:untrack", act: "does", text: "Hides files from the Changes tree locally, shows them again, undoes the last change, or lists what is hidden. Nothing is committed. Needs untrack." },
      ],
    },
    {
      id: "docs",
      name: "Memory and project docs",
      hl: "group:skills-commands",
      line: "Keep notes and project documents tidy.",
      rows: [
        { label: "/ctx", hl: "name:ctx", act: "does", text: "Sets up (init), analyzes and checks the private project-context folder, and adds the findings folders. Needs project-context." },
        { label: "/figma [variant]", hl: "name:figma", act: "does", text: "Converts exported Figma SVG files to code. Variant code runs the script only, with no tokens; code|kit (the default) adds a cleanup pass; kit lets a model write the page and gates it with the script. Needs figma." },
      ],
    },
    {
      id: "output",
      name: "Output and add-on controls",
      hl: "group:skills-commands",
      line: "Find the right command, shape what comes back, and steer the opt-in add-ons.",
      rows: [
        { label: "/kit", hl: "name:kit", act: "does", text: "Writes a table of the installed commands (variants, what each does, purpose, examples) to an HTML page and replies with one link, so nothing from the table enters the session. With words it names the best-fit command; /kit role frontend cuts the table to one job role. Needs skill-scope." },
        { label: "/format", hl: "name:format", act: "does", text: "Sets the response shape for the session: table, bullets, oneline, bool or reset. No script." },
        { label: "/api-mode", hl: "name:api-mode", act: "does", text: "Switches Claude Code between the free unified router and your subscription: free, claude, or no argument to see the current mode. It rewrites the nine router keys in ~/.claude/settings.json as one unit, backs the file up first, and applies from the next session. free needs UNIFIED_API_KEY in ~/.ai-dev-kit/.env. --doctor lists every layer that sets the backend." },
        { label: "/kaggle", hl: "name:kaggle", act: "does", text: "Runs a finished plan's coding tasks on a free Kaggle GPU model, then you review the result. Subcommands: setup, plan, run, fetch, retry, status, stop, usage, review, learn. run and retry use GPU quota, so only you start them. run can write the code on the Unified API instead with --via auto|kaggle|unified. Needs kaggle." },
        { label: "/diagram", hl: "name:diagram", act: "does", text: "Detects, checks or builds a stack or structure diagram from a spec. Logos are downloaded only after you agree. Needs diagram." },
      ],
    },
  ],
  finder: [
    { situation: "You want a health check of the whole project", item: "/audit", hl: "name:audit" },
    { situation: "You are about to commit", item: "/commit-check", hl: "name:commit-check" },
    { situation: "You want files out of the Changes tree", item: "/untrack hide <paths>", hl: "group:skills-commands" },
    { situation: "You hit a usage limit and want the other backend", item: "/api-mode", hl: "name:api-mode" },
    { situation: "You are resuming work from last time", item: "/pickup", hl: "name:pickup" },
    { situation: "You are ending a session", item: "/wrap-up", hl: "name:wrap-up" },
    { situation: "You forget which command fits", item: "/kit", hl: "name:kit" },
    { situation: "You are about to work as one job, such as frontend or SEO", item: "/role <name>", hl: "name:role" },
  ],
};
