import type { ModuleGuide } from "@/types/module-guide";

export const MODS_GUIDE: ModuleGuide = {
  slug: "mods",
  title: "Mods",
  line: "Hook-based plugins that run in code and can block an action.",
  intro: [
    {
      id: "in-code",
      kicker: "Chapter 1",
      title: "Skills ask. Mods enforce.",
      line: "A mod runs in code, so unlike a skill it fires every time.",
      moreLabel: "What a mod is",
      more: [
        "A skill is judged by the model and may not load. A mod is a hook on a tool call or a session event, so it runs whether or not the model remembers the rule.",
        "Mods are optional and fail open: if one breaks, your work continues. No kit rule depends on one.",
        "Mods need Claude Code 2.1.287 or later. They are Claude Code only.",
      ],
    },
    {
      id: "install",
      kicker: "Chapter 2",
      title: "Review before you install",
      line: "A mod runs with your permissions and sees every prompt and tool call.",
      moreLabel: "How to install one",
      more: [
        "The mod-setup skill checks your Claude Code version, lets you pick mods, validates each one and shows what it can touch. You say yes per mod.",
        "Add the kit marketplace once with claude plugin marketplace add <path-to-ai-dev-kit>/mods, then install by name with claude plugin install <name>@ai-dev-kit-mods.",
        "The installer can install them for you: install-kit.cli.js install --mods recommended, or mods --root <project> --mods <name>,<name> for a project that is already installed. It installs a mod only with the skills, standards or context code it needs, pulls in the skills a named mod needs, and asks about each mod right after you pick the skill it pairs with.",
        "Several mods run a script that ships with a skill. A mod whose skill is missing loads fine but does nothing, by design.",
        "Start with the mods that block mistakes (precommit-gate, guard, standards-chain); add the others as you need them. Turn one off in /plugin, or start with --safe-mode to turn them all off for a session.",
      ],
    },
  ],
  itemsKicker: "Group",
  items: [
    {
      id: "blockers",
      name: "Blockers",
      hl: "group:mods",
      line: "These deny an action before it happens.",
      rows: [
        { label: "precommit-gate", hl: "name:precommit-gate", act: "does", text: "Gates git commit and push, in Bash and PowerShell. Blocks leaked secrets, secret files, bad messages and --no-verify. Needs the pre-commit skill's check.js." },
        { label: "guard", hl: "name:guard", act: "does", text: "Denies edits to secret files, lockfiles and .git, and destructive commands: root-like recursive deletes, force push, reset --hard, clean -f, publish, download piped into a shell. Config in .claude/guard.json." },
        { label: "standards-chain", hl: "name:standards-chain", act: "does", text: "Denies the first Edit or Write of a file until its coding-standards chain has been read, and again after a compaction. Does nothing without a coding-standards folder." },
        { label: "aiignore-guard", hl: "name:aiignore-guard", act: "does", text: "Keeps the AI out of files it should not read: your .aiignore, paths that belong to another role, the current task's scope. Does nothing without these files." },
      ],
    },
    {
      id: "shapers",
      name: "Result shapers",
      hl: "group:mods",
      line: "These change what the model sees, not what it may do.",
      rows: [
        { label: "edit-check", hl: "name:edit-check", act: "does", text: "After each Edit or Write, runs the pre-merge-gate skill's edit-check.js and shows the model only the problems: syntax, ESLint, Stylelint and coding-standards rules." },
        { label: "output-compact", hl: "name:output-compact", act: "does", text: "Runs session-budget's compact.js on every Bash or PowerShell result before the model reads it. Drops noise, keeps every failure line." },
        { label: "image-fit", hl: "name:image-fit", act: "does", text: "Before the model reads a screenshot or image, runs optimize-assets's fit.js and reads a smaller copy sized to the smallest text in the picture, so it costs fewer image tokens. The original is never changed. Pick it once during install and it runs by itself from then on, with nothing to switch or type; to read an original, ask for full quality in the prompt." },
        { label: "prefilter-rank", hl: "name:prefilter-rank", act: "does", text: "Ranks Grep and Glob results of 5 to 24 files by relevance to the task, using the local Laya prefilter. Each file is scored by its path plus a purpose line (first comment block, or the description or first heading of a markdown file). Stays silent when fewer than half the files have a purpose line or after a keyword Grep where every file matches. Calls 127.0.0.1 only. Does nothing if Laya is not set up." },
        { label: "batch", hl: "name:batch", act: "does", text: "Adds one read-only tool, mcp__batch__run, that runs up to 25 Read, Glob and Grep lookups in one call and trims each result inside the tool before the model sees it. It cannot edit or run commands. Keeps a per-session savings count (/batch-stats). Measured on 3 read-only tasks: total tokens 28% lower on Haiku 5.5 and 34% lower on Sonnet 5.5, correctness equal or better. Install it with install-kit --batch on." },
      ],
    },
    {
      id: "reminders",
      name: "Reminders",
      hl: "group:mods",
      line: "One line, once, and never a block.",
      rows: [
        { label: "debug-nudge", hl: "name:debug-nudge", act: "does", text: "At the second failed fix of a test or build command, reminds the model to stop editing and apply the debug-protocol skill." },
        { label: "eta-nudge", hl: "name:eta-nudge", act: "does", text: "Nudges once when a command is backgrounded, then every 10 minutes after the first 5, to restate a time estimate. Never computes one." },
        { label: "design-audit-offer", hl: "name:design-audit-offer", act: "does", text: "After the second distinct UI file edit in a project with a design source, tells the model to offer a UI/UX audit once. Never audits or changes the design." },
        { label: "state-audit", hl: "name:state-audit", act: "does", text: "After each Edit or Write of UI code, runs the implicit-state-audit scan with no model and shows only the hidden-state findings. Adds nothing for a clean file. An optional second reviewer runs only if the project sets one in .claude/state-audit.json. Never blocks." },
        { label: "skill-hint", hl: "name:skill-hint", act: "does", text: "On a typed prompt, matches keywords in code with no model call and attaches one line naming skills that may apply, once per skill per session. An archived skill is named with the /unarchive command. For debug-protocol and plan-first it also asks a local model when the keywords miss, and it attaches one role line per session. It never loads, archives or restores anything." },
        { label: "marker-guard", hl: "name:marker-guard", act: "does", text: "When a reply does not start with the [CX] marker your protocol file defines, shows one warning line beneath it. After a compaction it shows one notice. Never blocks." },
      ],
    },
    {
      id: "context",
      name: "Context and measuring",
      hl: "group:mods",
      line: "Add context, or just watch.",
      rows: [
        { label: "feature-usage", hl: "name:feature-usage", act: "does", text: "Records which skills load, commands are typed and kit scripts run, one name-only row each in ~/.ai-dev-kit/usage/log, and adds /kit-usage (on, off, notify, status, report). Observes only. The report needs session-budget's usage.js. Installing with usage tracking on enables it for you. Its one-line notice on first use of a feature is on by default and costs no tokens. The optional VS Code extension kit-status reads the same log for a kit: N status-bar counter." },
        { label: "session-journal", hl: "name:session-journal", act: "does", text: "Keeps a script-written journal of one session outside the project in ~/.ai-dev-kit/sessions/: the ask, files edited, commands run with secrets scrubbed, failures. After a compaction the summarizer is handed those facts. Journals idle 5 hours or more are deleted at the next session start. Never touches handover.md." },
        { label: "gap-log", hl: "name:gap-log", act: "does", text: "Appends each STANDARDS GAP line an answer contains to .claude/standards-gaps.jsonl (time, session, gap), so the holes in the standards pile up for the maintainer. Adds no text to the answer or context, and stops at 1 MB." },
        { label: "learnings-inject", hl: "name:learnings-inject", act: "does", text: "Adds a skill's learnings.md to the Skill call result once per session, so the skill's start-of-skill read needs no tool call. Context only." },
        { label: "web-digest", hl: "name:web-digest", act: "does", text: "Answers a WebFetch call with a short digest of the page (Obscura fetches it, the free router answers one question) and falls through to Claude's own tool on any failure. Opt-in, needs the web-digest add-on." },
        { label: "web-search", hl: "name:web-search", act: "does", text: "Answers a WebSearch call with a compact hit list from the free router and falls through to Claude's tool on any failure. Opt-in, needs the web-search add-on and UNIFIED_API_KEY." },
      ],
    },
  ],
  finder: [
    { situation: "You want leaked secrets kept out of commits", item: "precommit-gate", hl: "name:precommit-gate" },
    { situation: "You want destructive commands stopped", item: "guard", hl: "name:guard" },
    { situation: "You want edits to wait until the standards were read", item: "standards-chain", hl: "name:standards-chain" },
    { situation: "You want a warning when the [CX] marker is dropped", item: "marker-guard", hl: "name:marker-guard" },
  ],
};
