<div align="center">

# AI Dev Kit: Agent Skills, Coding Standards and Claude Code Mods

**Agent skills, optional MCP tools, and layered coding standards for AI-assisted development — Claude Code, OpenCode, Codex, Antigravity, and any coding agent that reads markdown.**

**AI Dev Kit** is a free, MIT-licensed toolkit that makes AI coding agents behave the same way every session and spend fewer tokens. It has 65 portable skill files (the OpenCode router carries 10 more per-model files), layered coding standards for CSS, HTML, JavaScript, TypeScript, accessibility, SEO, performance, Git and QA, 25 opt-in slash commands, 20 Claude Code mods that enforce the rules in code, and opt-in local MCP servers, text-to-speech and reply personas. Install it by cloning it into your project and saying one sentence; the clone can be deleted afterwards. Measured always-on context for a Claude Code install with the standards: about 2,200 tokens for the 13 pinned skills, about 2,800 for the default install and about 4,400 with every skill kept active (one install of each profile on one Windows machine, chars/4 x 1.5, see [what an install costs](#what-an-install-costs)).

[![License: MIT](https://img.shields.io/github/license/AftabIbrahimKazi/ai-dev-kit?style=flat-square)](LICENSE) [![GitHub stars](https://img.shields.io/github/stars/AftabIbrahimKazi/ai-dev-kit?style=flat-square)](https://github.com/AftabIbrahimKazi/ai-dev-kit/stargazers) [![GitHub forks](https://img.shields.io/github/forks/AftabIbrahimKazi/ai-dev-kit?style=flat-square)](https://github.com/AftabIbrahimKazi/ai-dev-kit/forks) [![Last commit](https://img.shields.io/github/last-commit/AftabIbrahimKazi/ai-dev-kit?style=flat-square)](https://github.com/AftabIbrahimKazi/ai-dev-kit/commits/main)

---

Listed under AI Hub → Skills on Three.js Resources — a curated directory for Three.js AI tools.

[![Featured on Three.js Resources](https://img.shields.io/badge/Featured%20on-Three.js%20Resources-4CAF50?style=for-the-badge&logo=three.js&logoColor=white)](https://threejsresources.com/ai/skills/ai-dev-kit)

</div>

---

**Why use it**

- **Consistent sessions.** The standards chain loads for each file you edit (the optional `standards-chain` mod makes that mechanical), and skills load when the agent recognises their trigger, so session ten behaves like session one. Skill loading is model-judged, not guaranteed; the mods are what enforce the critical gates.
- **Fewer wasted tokens.** Skills load only when relevant, reads are targeted, cheap models take the cheap work, and a script finds violations so the agent does not have to.
- **Standards that are enforced, not just written down.** Rules are testable, the agent self-checks before a commit, and gaps are flagged instead of improvised.
- **Cleanup of old or shared code.** `code-audit` counts violations across a whole project and lists the exact lines, so the agent reads only what is flagged.

## Index

- [Install into a project](#install-into-a-project) — clone it, run it, answer a few questions
- [Everything the kit does, at a glance](#everything-the-kit-does-at-a-glance) — what happens by itself vs. what you ask for
- [What's in the kit](#whats-in-the-kit) — the skills library and the coding standards it installs
- [Complete skills catalog](#complete-skills-catalog) — every skill, by category, with its purpose
- [Slash commands](#slash-commands) — every command you type, and when to reach for it
- [Optional AI tools: free and local MCP servers](#optional-ai-tools-free-and-local-mcp-servers-for-any-coding-agent) — UI prototyping, image reading/generation, local file prefiltering
- [Voice, narration and personas](#voice-narration-and-personas) — opt-in text-to-speech for replies, and reply personas
- [Claude Code mods (all twenty)](#claude-code-mods-all-twenty) — the plug-ins that enforce rules in code instead of relying on a skill loading
- [Scripts and git hooks](#scripts-and-git-hooks) — what every script does, and setting up git hooks for human commits
- [Maintaining the kit](#maintaining-the-kit) — keeping this repo and its installs in sync over time
- [Where things live, and how to turn things off](#where-things-live-and-how-to-turn-things-off) — every file the kit writes, and how to remove each one
- [Key ideas](#key-ideas) — the design philosophy behind the kit
- [Repository layout](#repository-layout) — the folder tree, annotated
- [The documentation website](#the-documentation-website) — the docs site lives on its own `site` branch, not in this folder tree
- [Recent additions](#recent-additions) — latest changes, newest first
- [Frequently asked questions](#frequently-asked-questions)
- [Contributing and support](#contributing-and-support)
- [License](#license)

## Install into a project

**Fastest path, if you're already working inside an AI coding chat** (Claude Code, OpenCode, Codex, Antigravity, or any agent that reads markdown). Clone the kit **into your project**, then ask the agent to install it:

```bash
cd your-project
git clone https://github.com/AftabIbrahimKazi/ai-dev-kit.git
```

Then, in `your-project`, say:

> read ai-dev-kit/skills/README.md and install

The installer copies markdown and small scripts only: no packages, no build step. Opt-in add-ons that need a tool (for example `narrate`, which uses Piper for speech) install it only when you ask.

**The `ai-dev-kit/` folder can be deleted once the install has finished.** Everything a project needs is copied into it (`.claude/skills/`, `.claude/commands/`, `CLAUDE.md`); nothing in the project points back at the clone. Keep the clone only if you want to run `update` or `uninstall` later; you can clone it again at any time and pass its path as `--library`.

**What a finished install looks like** (the full-install shape; a lean install has fewer skills):

```text
your-project/
  .claude/
    skills/             the installed skills, and inside coding-standards/ the standards themselves
    archived-skills/    skills parked by the lean start, restored by /next, /role or /archive restore
    commands/           the slash commands for the skills you installed
  CLAUDE.md             the session contract, kept under 2,000 characters
  handover.md           empty until the first /wrap-up
  project-context/      private project docs (gitignored), only with the project-context add-on
  findings/             bug reports, kit/ and project/, only with the project-context add-on
```

There is no project-level `coding-standards/` folder: the standards live inside the `coding-standards` skill, so they are read, archived and removed together with it.

**Working from a terminal instead, with no AI driving it** (or in OpenCode/Codex, which have no click-to-answer chat widget)? The same installer runs as a plain script with its own numbered-menu prompts — see the complete walkthrough below.

1. Clone the kit into the project (or keep one clone anywhere and point every project at it with `--library <path>`; either way, it's the same `install-kit.cli.js` doing the work).
2. Open your AI coding tool in that project and say:

   > read ai-dev-kit/skills/README.md and install

3. The core installs with no question; then you tick only the optional groups you want (stack skills, coding standards, audits, testing, memory, add-ons, MCP and cloud, model guidance, and so on), and only a ticked group asks anything more. The installer detects which coding tool you're in, copies the chosen skills to that tool's skill root (`.claude/skills/` for Claude Code, `.opencode/skills/` for OpenCode), wires the standards into that tool's session file (`CLAUDE.md` or `AGENTS.md` respectively), mechanically re-verifies the result, and reports what was installed — or exactly what still needs fixing before it's reported done. `install-kit` itself is never copied into your project — it always runs from wherever the library lives, against `--root <target>`, so there's nothing left behind to clean up afterward.

**How you answer those questions depends on where you're running it — pick based on that, not preference:**

| Where | How you answer | Best for |
|---|---|---|
| **Claude Code chat (recommended default)** | Click multiple-choice options at every decision point — mode, tool confirmation, which skills, comment style, context code. Typing only comes up for a hand-picked skill list or an override's specifics. | Anyone already working in Claude Code — fewest keystrokes, nothing to remember. |
| **OpenCode, Codex, or a plain terminal** | The installer asks each question as a plain numbered list — type the number of your answer and press Enter. No extra software to install first. | Tools with no click-to-answer chat widget, or installing with no AI in the loop at all — see the walkthrough just below. |
| **Direct CLI flags** (`--tool`, `--skills`, `--standards`, ...) | No questions at all; fully scripted. | CI, re-installs across many projects, or anyone who already knows exactly what they want. |

None of these change *what* gets installed — only how you're asked. If you're not sure, let whichever tool you're already in drive it; it'll default to the right mode for where it's running.

### Installing from a terminal, with no AI chat

Never used a terminal? [docs/install-terminal.md](docs/install-terminal.md) lists every keystroke: opening a terminal, checking Node.js, cloning, the one install command (with and without `--root`), and what each numbered question means. In short, from inside the cloned `ai-dev-kit` folder:

```shell
node skills/meta/install-kit.cli.js install
```

It uses the folder above the clone as your project, prints that assumption, and asks the rest as numbered questions (`<` goes back one step).

**Optional, after the install: the `learnings-inject` mod.** The installer copies skills only and never installs mods. Many skills end by appending a lesson to a project-local `learnings.md`, and their start-of-skill step reads that file only when this mod supplied it. Without the mod, the file is never read back. Run these two commands in a terminal, replacing `<path-to-ai-dev-kit>` with the full path of your clone:

```shell
claude plugin marketplace add "<path-to-ai-dev-kit>/mods"
claude plugin install learnings-inject@ai-dev-kit-mods --scope user
```

> **What this does, exactly.** The first command registers this kit's `mods/` folder as a local Claude Code marketplace named `ai-dev-kit-mods` (skip it if you already added it). The second installs one mod from it. The mod runs when a skill loads: it adds that skill's `learnings.md` (if one exists) to the result, once per skill per session, capped at 3000 characters. It observes and adds context only, never blocks, and fails open; it reads the `USERPROFILE` and `HOME` environment variables and makes no network calls. `--scope user` enables it for every project; use `--scope project` for the current project only. Mods run with your permissions, so read [`mods/learnings-inject`](mods/learnings-inject) first. Remove it with `claude plugin uninstall learnings-inject@ai-dev-kit-mods`. Requires Claude Code only. Other mods and the guided review: say `set up mods` ([`mod-setup`](skills/meta/mod-setup.md)).

<details>
<summary><strong>Every <code>install-kit.cli.js</code> command and flag</strong></summary>

Run as `node <path-to-ai-dev-kit>/skills/meta/install-kit.cli.js <command> [flags]` — use its full path (safest, works from any folder) or a relative one if your terminal is already sitting inside the kit folder. **Leave any flag below out on a real terminal and the script asks for it as a plain numbered question instead of erroring** — exactly like the walkthrough above, just for whichever piece you didn't already specify.

**`list`** — prints every skill (and its companions) the library can install; nothing is written to disk.

| Flag | What it does |
|---|---|
| `--library <path>` | Required. Path to the ai-dev-kit repo or any clone of it. |
| `--json` | Prints machine-readable JSON instead of plain text. |

**`install`** — copies the chosen skills (and, optionally, the standards system) into a target project. Safe to re-run; only files that actually differ get touched.

| Flag | What it does |
|---|---|
| `--library <path>` | Required. Where the skills are copied *from*. |
| `--root <path>` | Required. The target project to install *into*. |
| `--tool claude\|opencode\|codex\|antigravity` | Required. Which tool's skill root and session file to route to (`.claude/skills/`+`CLAUDE.md`, `.opencode/skills/`+`AGENTS.md`, or `.agents/skills/`+`AGENTS.md` for Codex and Antigravity; Antigravity also gets `.agents/hooks.json`). |
| `--skills a,b,c` | The skill names to install, comma-separated. Append `:companion1+companion2` to a name to install only specific companions of it (e.g. `mcp-manager:stitch`) instead of all of them. |
| `--standards` | Also installs the coding standards into the `coding-standards` skill folder (`.claude/skills/coding-standards/`) and generates the project's `CLAUDE.md`/`AGENTS.md` (an existing one is handled by `--existing-protocol`). Rows of the generated file that were left as template placeholders are not written. |
| `--comment-style-level none\|terse\|descriptive` | Sets how much the AI comments its own code. Only meaningful when `comment-style` is in `--skills`; carries forward automatically on a later `install`/`update` if you don't repeat it. |
| `--context-code X7\|none` | The 2–4 character marker RULE AI-01 asks for, stamped into the generated session-protocol file. Only used together with `--standards`. `none` writes a bare `[CX]` instead. |
| `--yes` (`-y`) | Answers every question with its default and asks nothing. It does not turn usage tracking on. |
| `--script-standard ts\|js\|js-and-ts` | Which script standard the project follows (exactly one applies). Only used with `--standards`. |
| `--active-standards all\|none\|css,html,...` | Keeps only the listed rows in the generated Active Standards table. Keys: `css`, `html`, `git`, `versioning`, `seo`, `performance`, `accessibility`, `qa`, `ai`, `design`, `ui`. Default `all`. |
| `--existing-protocol replace\|append\|keep` | When the project already has the session file (`CLAUDE.md` or `AGENTS.md`): `replace` it (the old copy is saved as `.bak`), `append` the kit protocol to it, or `keep` it as it is. |
| `--agent-ready` | Switches on rule UI-BTN-19: a button that deletes, pays or sends carries `data-agent-confirm`, and `code-audit` checks it (`"agentReady": true` in `.claude/code-audit.json`). |
| `--ai review=code+ollama`, `--ai goldfish=unified`, `--ai tests=ollama+unified`, `--ai image=unified`, `--ai coding=kaggle+unified` | Which outside models may do a job, so Claude spends fewer tokens: `code` is the free hidden-state scan, then `ollama`, `kaggle`, `unified` (tried in that order, Claude last). `none` is an empty list; `--yes` ticks nothing. Written to `.claude/ai-backends.json`. `--reviewer auto\|ollama\|static` still works and maps to the review list. |
| `--usage on\|off`, `--usage-notify on\|off` | Feature-usage tracking and its one-line notices. `on` also installs and enables the `feature-usage` mod; if that step fails the install prints the two commands to run by hand. |
| `--mods recommended\|all\|none\|a,b` | Installs Claude Code mods together with the skills they need, so a skill and the mod that enforces it are never left half installed. `recommended` is every mod whose skills, standards or context code are really in this install (`guard`, `precommit-gate`, `edit-check`, `output-compact`, `debug-nudge`, `eta-nudge`, `state-audit`, `style-guard`, plus `standards-chain` with the standards and `marker-guard` with a context code); `all` adds every other mod whose needs are met; `none` installs nothing. A named mod pulls in the skills it needs; one that needs standards, a context code or a ready Laya is skipped with the exact fix and nothing is half installed. Needs the `claude` command; Claude Code only. The table of needs is [`install-kit.mods.json`](skills/meta/install-kit.mods.json). Without it the interactive install asks right after the skills are chosen, and a non-interactive install prints which mods pair with what was installed. |
| `--mods-scope project\|user` | Where the mods from `--mods` are enabled. Default project. |
| `--batch on\|off` | Installs or removes the `batch` mod at project scope. |
| `--web-digest on\|off` | Installs or removes the `web-digest` mod at project scope (needs the `web-digest` add-on; Obscura and the free router make it work, anything missing leaves Claude's own fetch in charge). |
| `--web-search on\|off` | Installs or removes the `web-search` mod at project scope (needs the `web-search` add-on and `UNIFIED_API_KEY`; anything missing leaves Claude's own search in charge). |
| `--web-search-sift router\|off` | Which sifter the `web-search` script uses, chosen once and written to `~/.ai-dev-kit/web-search.json`: `router` lets a free-router model copy out only the relevant facts (about 70% less text, about 3 times slower); `off` (default) keeps the free sentence scoring. Claude's own search is always the last fallback. |
| `--e2e-driver obscura\|chrome\|both\|none` | Which browsers the Playwright suite may run on (needs the `e2e-scaffold` skill). Both are opt-in. Stored in `.claude/e2e-drivers.json`; `obscura` is fetched machine-wide only if missing. One chosen: straight through. Both: Obscura first; if it is fully green Chrome double-checks it, and if Obscura has even one failure nothing more is done (`/e2e run --double-check` forces the full comparison). The interactive install asks, default No. |
| `--external <id>[,<id>]` | Opt in to an external tool the kit links but never bundles (listed in `skills/meta/install-kit.external.json`, today `obscura`, `freellmapi` (the free router) and `kitten-tts-2`, an optional voice engine whose weights come from the official Hugging Face repository). These tools are machine-wide, not per project: the installer first checks whether the tool is already there (fetched earlier, or on your PATH) and only when it is missing downloads it once, hash-checked, into `~/.ai-dev-kit/external/<id>/` and prints the credit line. Nothing is recorded in the project, `uninstall` leaves the tool alone, and `update` only re-pins a tool that is already present but behind the pinned version. Prerequisites are checked first and named with an install hint if absent (`git` for clones, a Python 3.10 to 3.12 for model tools, which get a private environment); `node skills/meta/install-kit.external.js check` reports what a fresh machine lacks. A failed fetch exits non-zero, and re-running resumes a partial download. The interactive install asks about each optional tool, default No. `node skills/meta/install-kit.external.js status` lists what is present. |
| `--force` | Overwrites the installed standards wholesale instead of only merging the files that changed, and overwrites a slash command the kit wrote but you edited. |
| `--no-commands` | Skip copying slash commands. By default `install` copies the command templates whose skill is installed (a command folder for Claude Code and OpenCode; skills for Codex, run as `$name`, and Antigravity, run as `/name`) and records each file with a hash. A file the kit did not write is never overwritten. Commands for the opt-in add-ons (`ctx`, `figma`, `diagram`, `kaggle`) are copied only when that add-on is installed. |
| `--keep-active` | Keep every installed skill loaded. By default `install` archives the freshly installed per-session skills, since the first task is not known yet; `/next tsk-start <task>`, `/role` or `/archive restore <name>` brings one back. |
| `--json` | Prints the result (including the verify check) as JSON instead of plain text. It also turns every question off, so pass `--skills` too; with `--json --yes` and no `--skills` only the shield and the standards are installed. |

**`update`** — re-syncs every installed skill (or only those named with `--skills`) with whatever the library currently has, overwriting edits made inside skill and standards files, and offers any pending skill-rename migrations. It also refreshes **archived** skills in place (they stay archived), refreshes slash commands you have not edited and adds newly eligible ones, and adds any hook block a newer kit ships to `.claude/settings.json` when the project already holds a kit hook (a project that never opted in to kit hooks is left alone).

| Flag | What it does |
|---|---|
| `--library <path>` | Required. |
| `--root <path>` | Required. |
| `--skills a,b` | Which already-installed skills to refresh. |
| `--all` | Refresh every skill the manifest (`.ai-dev-kit.json`) already tracks, instead of naming them. |
| `--context-code X7\|none` | Re-applies a new context code if the project has the standards installed. |
| `--no-commands` | Do not refresh or add slash commands. |
| `--apply-migrations a,b\|all` | Applies pending rename migrations for the named old skill name(s), or `all` of them — carries `learnings.md` forward, deletes the old folder only after the new one lands. Without this flag, a pending migration is only reported, never applied. |
| `--json` | Prints the result as JSON. |

**`uninstall`** — removes skill folders this kit installed, active or archived (an empty `archived-skills/` goes with them), plus the slash commands it copied that you have not edited. Never touches a hand-authored or third-party folder sharing the same skill root, even with `--all`.

| Flag | What it does |
|---|---|
| `--root <path>` | Required. |
| `--skills a,b` | Which installed skills to remove. |
| `--all` | Remove every skill the manifest tracks. |
| `--library <path>` | Optional. Where to read the kit's hook blocks and command templates from; defaults to the clone the script runs from. |
| `--remove-hooks` | Also removes the kit's hook entries from `.claude/settings.json`: only entries identical to the kit's, every other hook and setting stays. Without it the hooks stay and uninstall says so. |
| `--remove-standards` | Also deletes the kit's standards files inside `.claude/skills/coding-standards/` (never its `company/` folder, which holds your own docs; `--purge-company` removes those). The session-protocol file (`CLAUDE.md`/`AGENTS.md`) is **never** deleted by any flag — it may carry your own edits; remove it yourself if you want it gone too. |
| `--json` | Prints the result as JSON. |

**`archive`** / **`unarchive`** — move a skill between the active skill root and `<tool-dir>/archived-skills/` (still on disk, just invisible to the tool) and back. You rarely run it by hand: `/next <task>` archives the per-session skills the task does not name and restores the ones it does. On Claude Code, a plain message that clearly matches an archived skill makes the model read it for that task, without restoring it.

| Flag | What it does |
|---|---|
| `--root <path>` | Required. |
| `--skills a,b` | Which skills to archive (must currently be installed) or unarchive (must currently be archived). |
| `--all` | Archive every currently-installed skill, or unarchive every currently-archived one. |
| `--json` | Prints the result as JSON. |

**`probe`** — read-only. Prints, as JSON, everything an install conversation needs to know about a project: which tools it found (with their skill root and session file), the stack signals and their evidence, the script standard the project points to, three fresh context-code candidates, and whether it is already installed. `--skills a,b` adds the pairings worth a look (`install-kit.pairs.json`). Takes `--library` and `--root`.

**`merge-hooks`** — merges the six core hook blocks documented in `hooks-enforcement.md` (the standards reminders and gates, the `skill-scope` hooks and the `handover` size check) into `.claude/settings.json`, deduped, never touching anything else already in that file.

| Flag | What it does |
|---|---|
| `--library <path>` | Required. |
| `--root <path>` | Required. |
| `--json` | Prints the result as JSON. |

Details, including per-skill manual installs: [skills/README.md → Installing into a new project](skills/README.md#installing-into-a-new-project).

</details>

### What an install costs

Measured 2026-11-30 by installing each profile into an empty folder with the commands shown. Tokens are an estimate: characters of the always-loaded text (names and descriptions of the skills the model can invoke, command descriptions, and the `CLAUDE.md` file) divided by 4, times 1.5; no tokenizer was run. Command descriptions are counted although the kit's commands are manual-only and are probably not charged, so the figures lean high. Time is one run on one Windows machine, so read it as a rough order. Commands, files, size and time of the Current rows were measured again after the last commit (`/archive restore` replaced `/unarchive`); the token column was not recounted with the original method, and a simpler recount (names and descriptions only) gave 1,800, 2,074 and 3,833, the same order and gaps. "Published" is `origin/main` before this update (commit 057e33b); "Current" is this tree.

| Profile | Skills active | Commands | Files | Size | Always-on tokens | Install time |
|---|---|---|---|---|---|---|
| Default: the core kit, nothing opt-in (`install --yes`) | 11 | 13 | 56 | 333 KB | 1,349 | 0.3 s |
| Core plus the coding-standards system (`install --yes --standards`) | 11 | 13 | 163 | 739 KB | 2,021 | 0.5 s |
| Everything the kit ships, `--keep-active` | 54 | 25 | 309 | 1,936 KB | 5,870 | 0.8 s |

What the numbers say: the default install now carries only the core, so its always-on cost is about 1,350 tokens, down from 2,795 for the earlier "every skill, archived at install" default (the old measurement counted the 13 pinned skills plus the archive index). Every optional feature, including coding standards and comment style, is chosen in the install questions and adds its own cost only when chosen. The standards system adds about 670 tokens, nearly all of it the `CLAUDE.md` protocol file. The full row is larger than the earlier full row (4,377) because it now includes the model guides and every add-on, not 41 skills. The standards documents (about 410,000 characters) are not in these figures: they sit inside the `coding-standards` skill folder and load only for the file being edited, where a median file is about 1,350 tokens.

Correctness: all 85 test files in `tests/` pass on this tree (run 2026-11-30, Windows, Node; `AI_DEV_KIT_NO_OPEN=1 node tests/<name>.test.js` for one file). Verified: install, update, uninstall and `verify` into empty scratch folders; the `/kit` table and the help hook headlessly. Not verified: how the help hook's block message and `file://` link render in VS Code and in a terminal (only headless output was read), and the `[CX]` marker with the help hook and the AI-01 reminder hook running together (tested on haiku with a minimal `CLAUDE.md`, 2 to 6 runs per case).

## Everything the kit does, at a glance

You do not need to read the code to use the kit. This section says what exists, what happens by itself, and what you have to ask for. Details for each item are in the sections below.

**Happens by itself once installed**

| What | How it works | Needs |
|---|---|---|
| Skills load when their situation comes up (commit, failing build, big task, handover, model choice, and so on) | The agent reads each skill's short description and loads the file when it matches. This is model-judged, so it is not guaranteed; the items below are the guaranteed layer. | the skills |
| Standards are read before a file is edited | The `standards-chain` mod denies the first edit of a file until its standards chain has been read | `standards-chain` mod |
| Commits are checked | The `precommit-gate` mod (and optional git hooks) block leaked secrets, secret files, bad commit messages and `--no-verify` | `precommit-gate` mod, or `/githooks` |
| Edits are checked | The `edit-check` mod runs syntax, lint and standards checks after each edit and shows only the problems | `edit-check` mod |
| Dangerous actions are stopped | The `guard` mod denies edits to secret files, lockfiles and `.git`, and destructive commands such as force push or `reset --hard` | `guard` mod |
| Noisy command output is shortened | The `output-compact` mod shrinks test and build logs and keeps every failure line | `output-compact` mod |
| Screenshots cost fewer tokens to read | The optional `image-fit` mod, picked once at install, shrinks each image the AI reads to the smallest size that keeps its text readable; originals are never touched, and asking for full quality reads the original | `image-fit` mod, `optimize-assets` skill |
| Reminders at the right moment | `debug-nudge` (failed fix), `eta-nudge` (long or backgrounded task), `skill-hint` (a skill that may apply), `prefilter-rank` (ranked read order) | those mods |
| Only the skills a task needs are loaded | Nothing moves on its own. `/next <task>` archives what the task does not need and restores what it does; `/archive <name>` and `/archive restore <name>` park and bring back single skills; `/wrap-up` and `/pickup` list what moved. Archiving the optional set removes about 1,600 tokens from every turn (measured 2026-11-30: the full install against the default one, chars/4 x 1.5). | `skill-scope` (pinned), Claude Code hooks |
| Notes that grow without limit are flagged | A session-start hook runs `handover/size.js`, which stays silent unless `handover.md` is over 120 lines or has stacked session sections, or a `learnings.md` is over 30 bullets. | `handover` (pinned), Claude Code hook |
| Replies are read aloud | A Stop hook keeps each reply; press Play to hear it (like claude.ai), or switch to auto to speak every reply | `narrate` add-on |
| On-screen controls for narration and persona | A footer tray, sidebar and Play button in VS Code | `extensions/narrate-buttons` |
| See which kit features fire (VS Code) | A `kit: N` status-bar counter and a short flash on first use of each feature; reads the usage log, no tokens. The installer puts it in when usage tracking is on | `extensions/kit-status` |
| Replies are spoken in a chosen persona | A local model rewrites only the spoken text; the chat is unchanged and no Claude tokens are spent. An in-chat persona is opt-in per project (`--project on`) | `personality` and `narrate` add-ons |

**If an editor extension did not install** (`kit-status`, `narrate-buttons`). The installer copies each into every editor it finds (VS Code, Insiders, Cursor, Windsurf, Antigravity, and their remote twins), checks every file, clears a stale uninstall mark and says so in the terminal. When there is no editor folder or the copy fails it prints the reason and the exact command; run it yourself, then fully quit and reopen the editor:

```
node extensions/kit-status/install.js
node extensions/narrate-buttons/install.js
```

If an editor shows *Error loading webview … Could not register service worker*, that is the editor's own cache: close every window, delete the `Service Worker`, `Cache` and `CachedData` folders under its data folder (`%APPDATA%Code`, `%APPDATA%Antigravity`, `~/Library/Application Support/Code`, `~/.config/Code`), and start it again.

**You ask for it**

| What | How |
|---|---|
| Install the kit into a project | say `read skills/README.md and install` |
| Slash commands | type them: `/audit`, `/commit-check`, `/pickup`, `/wrap-up`, `/next tsk-note <task>` and more ([full list](#slash-commands)) |
| A skill on purpose | type `/<skill-name>` (for example `/debug-protocol`) |
| Optional MCP tools | say `set up MCP servers` |
| Claude Code mods | pick them in the install questions, `--mods recommended`, or say `set up mods` |
| Git hooks for every tool | type `/githooks` |

## What's in the kit

The kit is two independent systems that share one install path. `skills/` teaches an AI coding agent *how to work* — session discipline, model-specific behavior, memory, coordination. `coding-standards/` teaches it *what correct code looks like* for this project — language rules, file-role conventions, framework overrides. In a project the standards install inside the `coding-standards` skill, which is what loads and enforces the standards chain during a session.

Every skill is a single portable markdown file with `name` + `description` frontmatter — the description is situation-first ("use whenever … load this BEFORE …") so it loads only when relevant — and reads a project-local, gitignored `learnings.md` sidecar at start and appends a lesson at end, so this repo stays the clean upstream while each install compounds its own experience. Every standard is testable and declarative, with wrong/right examples wherever a rule could be misread, and flags a gap (`RULE AI-12`) rather than inventing a rule where the standards are silent. They interlock at one seam: the `install-kit` skill installs both in one pass, and the `coding-standards` skill is what actually loads and walks the standards chain during a session — without it, the standards are just reference documentation.

### `skills/` — the self-improving skills library

Full catalog: [skills/README.md](skills/README.md)

| Category | Covers | Representative skills |
|---|---|---|
| `models/claude/` | Protocols tuned to each Claude model's actual behavior | `fable-5-2`, `opus-5-6`, `sonnet-5-6`, `haiku-5-5` (current) plus `claude-all-models` (fleet routing), `hooks-enforcement` (opt-in Claude Code hooks) |
| `models/opencode/` | Open-weight fleet driven through OpenCode | `opencode-all-models` (routing), GLM, DeepSeek, Kimi, Qwen3-Coder, MiniMax, Devstral, MiMo, gpt-oss, `local-small-models` (≤32B self-hosted) |
| `workflow/` | Session/process discipline, model-independent | `intent-capture` → `plan-first` → `interpretation-checkpoint` → `pre-merge-gate` / `pre-commit` pipeline; plus `handover`, `debug-protocol`, `session-budget`, `perf-audit`, `role-session` (parallel sessions), `e2e-scaffold`, `resolve-conflicts`, `responsive-check`, `optimize-assets`, `version-bump` |
| `standards/` | Loads and enforces the coding-standards chain; audits a whole project against the script-checkable rules; sets comment volume | `coding-standards`, `code-audit`, `security-audit`, `ui-design`, `ux-theory`, `comment-style` (none / terse / descriptive — token-saving, asked at install) |
| `memory/` | Persistent knowledge across sessions | `memory-bank` (repo-committed context/decisions), `memory-gardener` (prunes/merges learnings) |
| `stack/` | Tool setup | `shopify-toolkit-install` (pulls Shopify's own skills live) |
| `libraries/` | The author's own libraries | `strata-css`, `triforge` |
| `meta/` | Maintains the library itself | `skill-writer` (quality bar), `install-kit` (installer), `skill-scope` (pinned/archivable/addon classification), `mod-writer` and `mod-setup` (Claude Code mods), `command-writer` (slash-command standard), `cli-writer` (CLI and installer standard), `misfire-log` (opt-in: logs when a skill/mod/addon should have fired but didn't, for the next kit update) |
| `addons/` | Optional, user-opted capabilities — never installed by default | `system1-prefilter` (typed-decision prefiltering; hosted endpoint or the free local Laya model, exposed as the `prefilter` MCP tool), `project-context` (a private, gitignored folder of project docs with token-lean indexes, set up with `/ctx`), `narrate` (offline text to speech for Claude's replies), `blender` (a warm headless Blender driven by one CLI: specs, audits, baking, GLB export, a few lines per reply), `personality` (six reply personas by skill level) |
| `mcp/` | Optional MCP servers behind one meta skill — never installed by default | `mcp-manager` (setup interview, global files, per-project registration, MCP-first-then-fallback) + one companion per server: `stitch`, `local-vision`, `image-gen` |

### `coding-standards/` — the layered standards system

Full map: [coding-standards/index.md](coding-standards/index.md)

| Layer | What it is | Location |
|---|---|---|
| 1 — Universal global rules | One rule file per discipline, applies to every file of that type | `css-standards.md`, `html-standards.md`, and one script standard (`js-`, `ts-`, or `js-and-ts-standards.md` — never more than one per project) |
| 2 — Universal file-role rules | Partials for each file *role* within a discipline (e.g. a CSS token file vs. an overlay file; a script's entry vs. orchestrator vs. controller file) | matching `{discipline}-standards/` subfolder |
| 3 — Framework rules | Extends or explicitly overrides a universal rule (`OVERRIDES [file] RULE [n]`) | `frameworks/` — currently Astro, Bootstrap, Strata CSS |

| Cross-cutting | Covers |
|---|---|
| `git-standards.md`, `versioning-standards.md` | Commit/branch/PR conventions, package versioning |
| `seo-standards.md`, `accessibility-standards.md`, `performance-standards.md` | SEO structure/schema; WCAG 2.2 AA; load/runtime performance budgets |
| `qa/` (umbrella folder, not one file) | Definition of done, branch gates, logic/error checks, security, E2E testing, bug reporting |
| `ui-standards.md` | Element and pattern rules, 30 compact partials (plus 11 on-demand `.ref.md` detail files) in `ui-standards/` (button, fields, select, date, forms, stepper, table, filters, states, feedback, header, sidebar, page header, nav, upload, image, export, auth, charts, theming, customizer, tokens, landing, mobile, PWA, checklist and more). The `standards-chain` mod reads only the partial the file path names. |
| `ai-standards.md` | The AI behavioral contract — hallucination detection, `[CX]` context-integrity signal, read-efficiency rules — for every session regardless of tool |
| `tooling/` | Lint configs that mechanically enforce whichever rules above are machine-checkable |

## Complete skills catalog

Every skill in the kit, by category, with what it is for. Click a category to open it. The same catalog lives in [skills/README.md](skills/README.md). Install-kit installs the baseline workflow skills by default and offers the rest; add-ons and MCP servers are never installed unless you ask.

<details>
<summary><strong>models/claude/ — the Claude lineup</strong></summary>

| Skill | Purpose |
|---|---|
| [fable-5-2](skills/models/claude/fable-5-2.md) | Fable 5.2 protocol — when its price pays off, preserved-thinking rules, progress updates, autonomy/scope prompts |
| [opus-5-6](skills/models/claude/opus-5-6.md) | Opus 5.6 — current flagship; always-on thinking, `medium` default effort, forced-tool-use ban |
| [sonnet-5-6](skills/models/claude/sonnet-5-6.md) | Sonnet 5.6 — recalibrated effort, thinking always on, `medium` default effort, schema failure stop reason |
| [haiku-5-5](skills/models/claude/haiku-5-5.md) | Haiku 5.5 — first Haiku with adaptive thinking and effort, 1M context, fan-out/routing, breaking changes vs 4.5 |
| [claude-all-models](skills/models/claude/claude-all-models.md) | Fleet routing — right model per task, escalation rules, cost discipline |
| [hooks-enforcement](skills/models/claude/hooks-enforcement.md) | Optional Claude Code hooks assisting AI-01–AI-03 mechanically — Claude Code only |

</details>

<details>
<summary><strong>models/opencode/ — open-weight models driven through OpenCode</strong></summary>

| Skill | Purpose |
|---|---|
| [opencode-all-models](skills/models/opencode/opencode-all-models.md) | Open-weight fleet routing in OpenCode — GLM/DeepSeek/Kimi/Qwen/MiniMax, local vs. hosted |
| [big-pickle](skills/models/opencode/opencode-all-models.models/big-pickle.md) | Big Pickle — Zen's free stealth model (≈GLM-4.6, Sonnet-4.5/4.6-class); free-tier caveats, exit plan |
| [glm-5-2](skills/models/opencode/opencode-all-models.models/glm-5-2.md) | GLM-5.2 — open-weight flagship for long-horizon agents; latency/caching discipline |
| [deepseek-v4](skills/models/opencode/opencode-all-models.models/deepseek-v4.md) | DeepSeek V4 Pro — cheap frontier reasoning; promo-pricing and cache discipline |
| [kimi-k2-6](skills/models/opencode/opencode-all-models.models/kimi-k2-6.md) | Kimi K2.6 — retry-native agentic coder, best-in-class tool calling, vision-to-UI |
| [qwen3-coder](skills/models/opencode/opencode-all-models.models/qwen3-coder.md) | Qwen3-Coder 480B & Next — Apache-2.0 coding workhorse, self-hosting pick |
| [minimax-m3](skills/models/opencode/opencode-all-models.models/minimax-m3.md) | MiniMax M3 — cheapest frontier-cluster tokens; fan-out/bulk-edit worker |
| [devstral-2](skills/models/opencode/opencode-all-models.models/devstral-2.md) | Devstral 2 — Mistral's repo-surgery specialist, top open SWE-bench per dollar |
| [mimo-v2-5](skills/models/opencode/opencode-all-models.models/mimo-v2-5.md) | MiMo-V2.5 — Xiaomi dark horse, 1M context long-horizon agent at DeepSeek prices |
| [gpt-oss](skills/models/opencode/opencode-all-models.models/gpt-oss.md) | gpt-oss 120b/20b — OpenAI open weights, self-hosted reasoning + tool calling, harmony format |
| [local-small-models](skills/models/opencode/opencode-all-models.models/local-small-models.md) | ≤32B local tier — Ollama setup rules, context floor, tool-call smoke test, task ceiling |

</details>

<details>
<summary><strong>workflow/ — session and process discipline</strong></summary>

Pipeline for a new, non-trivial ask: `intent-capture` (pin *what*) → `plan-first` (decide *how*) → `interpretation-checkpoint` (verify the parsed detail, wide-blast-radius tasks only) → edit → `pre-merge-gate` → `pre-commit`.

**Core set** (install-kit installs these on every project with no question): `handover`, `agent-usage`, `mode-kernel`, `session-budget`, `debug-protocol`, `intent-capture`, `plan-first`, `interpretation-checkpoint`, `pre-merge-gate`, `pre-commit`. Everything else, including `coding-standards` and `comment-style`, is opt-in.

| Skill | Purpose |
|---|---|
| [handover](skills/workflow/handover.md) | Session continuity via handover.md — resume cold with zero re-explaining; also hosts the agent-handover mechanism |
| [agent-usage](skills/workflow/agent-usage.md) | Default-never Agent-tool policy — two scope-anchored exceptions, an ask-before-every-dispatch rule (a plan lists its agents), chaining-pattern efficiency rules |
| [mode-kernel](skills/workflow/mode-kernel.md) | Central table for how agent-usage/debug-protocol/coding-standards/perf-audit's stop-and-wait gates behave per session mode |
| [debug-protocol](skills/workflow/debug-protocol.md) | Reproduce → one hypothesis → cheapest disproof; no shotgun edits |
| [intent-capture](skills/workflow/intent-capture.md) | Goal + constraints + done-when before planning, for ambiguous asks |
| [plan-first](skills/workflow/plan-first.md) | 5-line plan + file list before multi-file work; in plan mode, plan for a cheaper executor model and verify its result |
| [interpretation-checkpoint](skills/workflow/interpretation-checkpoint.md) | Files/Changes/Assumptions breakdown for correction on multi-file, multi-parameter tasks |
| [session-budget](skills/workflow/session-budget.md) | Token discipline — targeted reads, no restating, cheap-model delegation; `compact.js` (verbose-output shrinker) and `usage.js` (feature-usage report) companions |
| [pre-merge-gate](skills/workflow/pre-merge-gate.md) | Self-check a diff against loaded standards before handoff or commit; `edit-check.js` companion runs the mechanical checks `scope.js` lists which areas a change reaches and whether a reviewer is needed, with no model call. |
| [pre-commit](skills/workflow/pre-commit.md) | Commit pass — stray files, debug leftovers, secrets, message format, version bump; `check.js` companion runs the mechanical checks; `install-hook.js` installs it as git hooks |
| [resolve-conflicts](skills/workflow/resolve-conflicts.md) | Resolve merge/rebase conflicts by mode (both, ours, theirs), pace (all, auto, step) and developer role; `scope.js` companion lists the conflict set and verifies role scope; [roles example](skills/workflow/resolve-conflicts.roles.example.json) ships `frontend` and `backend` |
| [responsive-check](skills/workflow/responsive-check.md) | Range-based viewport check and fix (RULE 17 zones by default; `--range`, `--min`, `--max`, `--width`, `--detect`); `probes.js` plans viewports and detects breakpoints, `measure.js` measures in Playwright |
| [optimize-assets](skills/workflow/optimize-assets.md) | Convert (webp, avif, jpg, mp4, woff2 ...), compress and pre-compress (gzip, brotli) assets with the converters installed; `convert.js` companion also scans for heavy assets and lists references; originals are never touched |
| [implicit-state-audit](skills/standards/implicit-state-audit.md) | Find hidden state machines in UI code (boolean-flag explosion, scattered DOM state, timer-sequenced state); `scan.js` companion finds them for 0 tokens, an optional second reviewer (Ollama, Kaggle or the Unified API) reads only flagged files |
| [readme-writer](skills/workflow/readme-writer.md) | Write, restructure or fact-check a README: hook first, every count, flag and metric checked against the code; `audit.js` companion checks links, counts, flags, sample sizes and size |
| [version-bump](skills/workflow/version-bump.md) | Bump a `package.json` version (major/feature/patch/alpha/beta/rc/release) and insert the matching `CHANGELOG.md` entry, scoped to the whole project, one group, or one package; `bump.js` companion runs the mechanical edit |
| [perf-audit](skills/workflow/perf-audit.md) | Measured, ranked performance audit (payload → loading → runtime → 3D) |
| [test-run](skills/workflow/test-run.md) | Runs the tests outside the model loop and returns a verdict plus failures grouped by cause, never the raw log; optional local, remote or Claude condenser only on a failure |
| [role-session](skills/workflow/role-session.md) | Parallel-session lane protocol — role charters, atomic file claims, git token, session ids (+ [templates](skills/workflow/role-session.templates.md), [cross-tool protocol](skills/workflow/role-session.protocol.md)) `claim.js` takes, lists and releases session ids, roles, file claims and the git token. |
| [e2e-scaffold](skills/workflow/e2e-scaffold.md) | Scaffold reusable Playwright config/fixtures/smoke-test once per project — pairs with `qa/e2e-testing.md` |

</details>

<details>
<summary><strong>standards/ — convention systems</strong></summary>

| Skill | Purpose |
|---|---|
| [coding-standards](skills/standards/coding-standards.md) | Load & enforce the layered coding-standards/ chain before any edit |
| [ux-theory](skills/standards/ux-theory.md) | The designer's craft values (colour, type, composition, motion, sfx and vfx) in field terms, one topic file each; read only while a theme is built or extended. Archived by default; once a theme doc has a `## Component inventory` heading it restores only for "new card", "variant" and similar expansion phrases |
| [code-audit](skills/standards/code-audit.md) | Project-wide audit of the script-checkable standards rules (CSS, HTML, JS/TS, page SEO/a11y/perf, git history, versioning) for cleanup of old or multi-dev code; `audit.js` companion counts violations by rule and lists `file:line`, so the model reads only what is flagged Opt-in rule sets set in `.claude/code-audit.json`: `slop` (section banners, comments that narrate history, hedging words, numbered names) and `agentReady` (UI-BTN-19, `data-agent-confirm` on buttons that delete, pay or send). |
| [comment-style](skills/standards/comment-style.md) | Per-project comment level — none (default) / terse / descriptive — asked at install, changeable any time; saves tokens |

</details>

<details>
<summary><strong>memory/ — persistent knowledge</strong></summary>

| Skill | Purpose |
|---|---|
| [memory-bank](skills/memory/memory-bank.md) | Repo-committed project memory — decisions, context, solved mysteries |
| [memory-gardener](skills/memory/memory-gardener.md) | Prune/merge learnings.md files and memory banks so knowledge compounds; `stale.js` companion lists bullets that name deleted files; `feedback.js` records lessons that help any project in a local, gitignored `kit-feedback.md` (scrub-checked, never pushed) |
| [skill-ablation](skills/memory/skill-ablation.md) | Periodic archive-and-run-bare pass — restore only instructions real work proves are missing |

</details>

<details>
<summary><strong>stack/ — technology-specific</strong></summary>

| Skill | Purpose |
|---|---|
| [shopify-toolkit-install](skills/stack/shopify-toolkit-install.md) | Live-pull Shopify's own AI toolkit skills into a project — never forked into this kit |

</details>

<details>
<summary><strong>addons/ — optional, user-opted capabilities</strong></summary>

| Skill | Purpose |
|---|---|
| [system1-prefilter](skills/addons/system1-prefilter.md) | Provider-agnostic System-One-typed-decision prefilter — cuts fetching-stage tokens via MCQ/boolean candidate filtering + deterministic confidence-ladder escalation (`ladder.js`). Local free provider: Laya (`laya-ctl.js` sets up and runs it offline; `prefilter-mcp.js` exposes it as an MCP tool). Opt-in only, never in any default install. |
| [personality](skills/addons/personality.md) | Six original personas (female and male at novice, mid and pro skill levels) that change how replies are worded; SessionStart hook, user-replaceable persona files; wording only, never facts |
| [narrate](skills/addons/narrate.md) | Stop hook that reads each reply aloud (play-button or auto mode, British Piper male/female voices, mute, volume, speed, pitch, reading-time limit); no tokens, never touches Claude |
| [blender](skills/addons/blender.md) | One warm headless Blender behind a CLI (`bl.py`): build from a JSON spec, four-angle preview, budget audit for game, web or app, bake to one PBR material, GLB export, any Blender Python through `exec`; a few lines per reply, no MCP |
| [diagram](skills/addons/diagram.md) | Script-drawn stack and structure diagrams: `diagram.cli.js` detects a project into a spec, lays it out, checks it and renders light/dark SVG plus HTML for READMEs and sites; Claude only confirms roles and guessed links; `/diagram` |
| [modern-web](skills/addons/modern-web.md) | Optional add-on: `modern-web.cli.js` runs Chrome's modern-web-guidance `legacy-scan` (pinned version, fetched with npx) and prints a short table of legacy patterns (jQuery modals, XHR, old layout tricks) with the guide to fetch for each; kit standards win on modals and forms; offline it skips quietly |
| [log-db](skills/addons/log-db.md) | Optional add-on: stores long command output in a local SQLite database and gives the model a short digest it can query. A session-start line says which commands to run through it, including ones that were long before; Codex, Antigravity and OpenCode also capture long output afterwards. Needs Node 22.13 or later. |
| [invariants](skills/addons/invariants.md) | Optional add-on: proves a project rule's check can fail by breaking the code on purpose, probes a script for edits no check notices, and flags rules whose code changed since they were last verified. A script, no model. Never part of a default install. |
| [kaggle](skills/cloud/kaggle/kaggle.md) | Optional add-on: sends a finished, executor-ready plan to a private Kaggle GPU notebook running qwen3-coder (Ollama), pulls the files back into a staging folder, gates them locally, retries failures twice, and hands Claude only what is left; budget ledger, 40-minute cap, no cancel needed |
| [figma-code](skills/addons/figma-code.md) | Optional add-on: `figma-code.cli.js` turns an exported Figma SVG into pixel-matched HTML and CSS (real text, flex where the geometry is exact, inline SVG for gradients and paths), then proves it with a headless-browser pixel diff; rule-driven standards pass (risky rules reverted on their own) and Next, Astro and Laravel components; `/figma code` |
| [web-digest](skills/addons/web-digest.md) | Optional add-on: `web-digest.cli.js` fetches one public page as text with Obscura, trims it in code and asks the free router one question, printing a short answer (private addresses refused; any failure says `skip:` and Claude's own fetch runs); the optional `web-digest` mod does this for every WebFetch call (`--web-digest on`); measured -33% cost on three real pages, wall time higher |
| [web-search](skills/addons/web-search.md) | Optional add-on: `web-search.cli.js` sends one query to the free router's `/v1/search` (the router picks the engine), trims the hits in code (no model) and prints title, link and a short snippet per hit; any failure says `skip:` and Claude's own search runs; the optional `web-search` mod does this for every WebSearch call (`--web-search on`); measured -74% cost on three fact questions |
| [project-context](skills/addons/project-context.md) | Private, gitignored `project-context/` docs folder with an `INDEX.md` per sub-folder (setup by auto-detect, project type or custom list); `scan.js` companion tracks changes so only new files are re-read; guarded against commits |

</details>

<details>
<summary><strong>mcp/ — optional MCP servers, one manager</strong></summary>

Free and local tools for any MCP-capable agent (Claude Code, OpenCode, others): UI prototyping, image reading, image generation. Say *"set up MCP servers"* after the install and `mcp-manager` runs the interview. **Heavy files are global, registration is per project:** scripts in `~/.ai-dev-kit/mcp/`, models and ledgers in `~/.ai-dev-kit/<server>/`, keys in `~/.ai-dev-kit/.env` (nothing is copied per project), while the server entry and its routing rules go in the project, so only projects that chose a server pay its tool-list tokens. Each installer runs a hardware preflight first.

| Skill | Purpose |
|---|---|
| [mcp-manager](skills/mcp/mcp-manager.md) | Meta skill for all opt-in MCP servers — setup interview (servers × AI tools × scope × keys × routing), per-tool config wiring, "MCP first, then fallback" rules. Opt-in only. `config.js` merges a server into a tool's config without overwriting its other keys. |
| [local-vision](skills/mcp/mcp-manager.local-vision.md) | Server file + `local-vision.js` — free offline image reading (Qwen3-VL-2B/4B via llama.cpp) for models without vision; hardware-aware installer (CPU/CUDA/Vulkan/Metal) + stdio MCP in one script; verified in real OpenCode |
| [image-gen](skills/mcp/mcp-manager.image-gen.md) | Server file + `image-gen.js` CLI/MCP — image generation for sites/apps through the free router (Unified API) → labelled placeholder; paused for an hour after a quota error, every step reported as a notice; plus `enhance_image` — ImageMagick colour grading, levels, sharpen, denoise for existing photos (no AI, no quota) |
| [stitch](skills/mcp/mcp-manager.stitch.md) | Server file (companion of mcp-manager) — Google Stitch UI prototyping, free for now; try first, fall back to artifact/HTML flow |

</details>

<details>
<summary><strong>libraries/ — the user's own repos</strong></summary>

| Skill | Purpose |
|---|---|
| [strata-css](skills/libraries/strata-css.md) | Strata CSS framework (Frameworks/strata) — use, debug, fix at source |
| [triforge](skills/libraries/triforge.md) | @triforge Three.js suite (3D/three-js) — package picking, FINDINGS workflow |

</details>

<details>
<summary><strong>meta/ — maintaining the library itself</strong></summary>

| Skill | Purpose |
|---|---|
| [skill-writer](skills/meta/skill-writer.md) | The quality bar for writing new skills — triggers, checkable rules, loop |
| [command-writer](skills/meta/command-writer.md) | Quality bar for slash commands in `skills/commands/` — script first, one scoped permission, capped output, registration checklist. Used only when building the kit, never in normal dev work |
| [cli-writer](skills/meta/cli-writer.md) | Quality bar for CLI tools and installers — zero dependencies, prompts only on a TTY, safe re-runs, novice walkthrough first, cold-start tests. Used only when building the kit, never in normal dev work |
| [mod-writer](skills/meta/mod-writer.md) | Quality bar for Claude Code mods — mod vs script vs hook, fail-open rules, validate/test loop, API traps. Claude Code only |
| [mod-setup](skills/meta/mod-setup.md) | Opt-in installer for the kit's mods in [`mods/`](mods/) — version/surface check, review of what each mod touches, install, confirm. Claude Code only |
| [install-kit](skills/meta/install-kit.md) | Install, update, uninstall, archive/unarchive or merge git hooks into any project — the core by default, with optional features chosen from grouped questions; `cli.js` does the mechanical copy/move deterministically (tracked by a `.ai-dev-kit.json` manifest), `verify.js` mechanically re-checks the result before the install is reported done; click-to-answer in Claude Code, a plain numbered-menu prompt elsewhere (no package install needed); runs from the library, never copied into the target project |
| [skill-scope](skills/meta/skill-scope.md) | Canonical pinned/conditional-pinned/archivable classification — install-kit and handover both read this, edited nowhere else Also maps twelve job roles (frontend, backend, seo, devops and more) to the skills, standards files and commands each needs (`role.js`, `/role`). |
| [misfire-log](skills/meta/misfire-log.md) | Opt-in add-on — logs a misfire (a skill/mod/addon that should have fired but didn't, or got bypassed) the moment one is noticed; `misfire-log.report.js` ranks the repeat offenders for the next kit update |

</details>

## Slash commands

Slash commands are shortcuts **you** type; the agent never runs them on its own. Anything typed after the name is passed to the command (`/audit src/components`). Most of the kit needs no command: the mods and git hooks fire by themselves, and skills load when the agent recognises their trigger. Reach for a command at the moments below. Type `/kit` in a session for a linked table of every installed command with its variants, what each does and an example. New machine? [`docs/first-run.md`](docs/first-run.md) shows what to install, if anything.

### Most useful commands

| Command | Use it when | How to use it |
|---|---|---|
| `/commit-check` | You are about to commit | `/commit-check` or `/commit-check --message "feat: add nav"`. Reports secrets, secret files, stray files and message format; a BLOCK means do not commit. |
| `/untrack` | You want files kept out of the Changes tree, locally | `/untrack hide .env.local cfg/ *.log` hides them even when edited; `/untrack show cfg/` brings them back; `/untrack list` shows what is hidden. Manual only, nothing is committed. |
| `/audit` | You want a health check of the whole project | `/audit`, `/audit src/` or `/audit --standard css,html`. Prints counts per rule and the worst files. |
| `/debug-protocol` | Something fails and the cause is unknown | `/debug-protocol the build fails with a weird error`. Forces reproduce first, one hypothesis, one change at a time. |
| `/plan-first` | The task is big or touches many files | `/plan-first add dark mode and a language switcher`. Gives a short file list and plan before any edit. |
| `/pickup` | Starting a session | `/pickup`. Loads `handover.md` (current state, in-flight work, next step) so nothing has to be re-explained. Reads only; edits nothing. |
| `/wrap-up` | Ending a session | `/wrap-up` or `/wrap-up next task is the pricing section`. Rewrites `handover.md` in place (no ever-growing log); the task you name goes first under Next steps. Does not commit. |
| `/eta` | A task is taking a while, or is backgrounded, and you want its time estimate without asking in prose | `/eta`. Shows the current task's (and checkpoint's) time estimate, time spent and left, and whether it changed. A hook answers it from the estimate `plan-first` recorded, so it costs no tokens and stays out of the chat; the model is not called. `plan-first` still states estimates unprompted past 5 min or for background/parallel work. |
| `/kit` | You forget which command to use | `/kit` writes a table (command, variants, what each variant does, purpose, examples) to an HTML page and prints one link to it; `/kit my build keeps failing` names the best command; `/kit role frontend` cuts the table down to one job role. `/kit --text` prints the same table as columns in the terminal. |
| `/format` | You want answers as a table, bullets, one-liners or yes/no | `/format bullets`; `/format reset` returns to the default (a table where the data has structure). |

<details>
<summary><strong>All commands, with arguments and what each needs</strong></summary>


**Kit commands** (templates in [`skills/commands/`](skills/commands/); installed on request by `install-kit` into `.claude/commands/` or `.opencode/commands/`; each runs a kit script and hands the output to the agent, so no skill has to be matched first):

| Command | What it does | Arguments | Needs |
|---|---|---|---|
| `/audit [kind]` | Audit the project. Kinds: `code` (default, standards), `security` (recon map), `state` (hidden state machines), `stale` (memory notes naming deleted files), `invariants` (prove rules can fail), `modern` (legacy web patterns), `plan` (goldfish review of a plan: `prepare` inline on Claude, or `local` on a local model) | code: a path, `--standard`, `--rule`, `--top N`; the others pass their script's options | `code-audit`, `security-audit`, `implicit-state-audit`, `memory-gardener`, `invariants`, `modern-web` |
| `/figma [path] [variant]` | Converts Figma SVG exports to code. Variants: `code` (script only, no tokens), `code\|kit` (script, then a kit cleanup pass; the default), `kit` (a model writes the page, the script gates it) | a file, a folder or several files; `--download-fonts`, `--fonts DIR`, `--force` | `figma-code` |
| `/commit-check` | Mechanical pre-commit check of the staged change | `--message "…"`, `--all` | `pre-commit` |
| `/untrack` | Hide files from the Changes tree locally, or show them again | `hide <paths>`, `show <paths>`, `list` | `untrack` |
| `/pickup` | Loads `handover.md` as the project state; reads only | none | `handover` |
| `/wrap-up` | Rewrites `handover.md` in place for the next session | optional: the next task | `handover` |
| `/archive [restore|list] [names]` | One command, three variants. `/archive [names]` parks skills you do not need this session in `archived-skills/` (no names: every archivable skill); `/archive restore [names]` brings them back now (no names: all); `/archive list` shows two separate sections, active and archived (with trigger words), and `/archive active` or `/archive archived` show just one. Parked skills stay on disk; `/next` also restores them | `restore`, `list`, or skill names | `skill-scope` |
| `/next` | Queues the next task (`tsk-note`: loads its skills, records it in `handover.md` under `## Next task`, then stops) or starts it (`tsk-start`: same, then begins). Hooks load skills automatically either way | `tsk-note` or `tsk-start`, then the task | `skill-scope` |
| `/role` | Picks a job role and restores that role's archived skills; it names the standards files to read. With no argument it lists the roles: frontend, backend, fullstack, qa, seo, devops, security, performance, designer, accessibility, docs, refactor. | none, or a role name | `skill-scope` |
| `/githooks` | Shows git hook status and offers to install them | none | `pre-commit` |
| `/resolve-conflicts` | Resolves merge/rebase conflicts: mode `both` (default), `ours`, `theirs`; pace `all`, `auto` (default), `step`; role guardrails | `--role frontend|backend`, `--out leave|ours|theirs`, `--note "…"` | `resolve-conflicts` |
| `/responsive-check` | Checks a page at range-based viewports (the seven RULE 17 zones by default) and proposes range-based fixes | `--range a-b` (repeatable), `--min N`, `--max N`, `--width W`, `--ranges a-b,…`, `--detect`, `--max-probes N` | `responsive-check` |
| `/optimize-assets` | Finds heavy assets, converts them (`webp`, `avif`, `jpg`, `mp4`, `woff2`, ...) or compresses them in place of the same format; originals are never touched | `scan [dir]`, `convert <paths> --to webp,avif`, `compress <paths>`, `precompress <paths>`, `tools`, `refs <assets>`, `--preset vision|web` | `optimize-assets` |
| `/dupe` | Copies a block wrapped in `<!-- dupe:name -->` markers into other files, swapping per-file text and image values; re-running replaces the earlier copy | `--from <file> --block <name> --to a,b --slots <json>`, `--lines a-b`, `--before/--after <text>`, `--dry-run`, `--json` | `plan-first` |
| `/version-bump` | Bumps a `package.json` version and inserts the matching `CHANGELOG.md` entry | `<major\|feature\|patch\|alpha\|beta\|rc\|release> [scope]`, `--added/--changed/--fixed/--removed "…"`, `--for major\|feature\|patch`, `--force`, `--dry-run` | `version-bump` |
| `/perf` | Weighs a build: JS/CSS gzip totals, heavy chunks and images, fonts, blocking scripts, lazy and LCP attributes; ranked, no fix applied | `--dist <folder>`, `--top N` | `perf-audit` |
| `/test` | Runs the project's tests and relays one line on a pass, or each distinct failure with the tests it breaks. Case words (`/test login expired token`) run only matching test files. A model is used only after a failure | `--model auto|none|local|kaggle|unified|claude[:haiku|sonnet|opus]`, `--allow sonnet:medium` | `test-run` |
| `/e2e` | Playwright scaffold status, or writes the config, fixtures and smoke test and wires `package.json`; installs nothing | `status`, `init [--port N] [--command "…"] [--dry-run] [--force]` | `e2e-scaffold` |
| `/ctx <init|analyze|status|add|detect>` | Sets up and maintains the private `project-context/` docs folder: folders by auto-detect, project type or your own list; an `INDEX.md` per folder so Claude reads facts, not raw files | `init [--folders a,b] [--copy]`, `analyze [folder]`, `status`, `add <folder> <file>`, `detect` | `project-context` |
| `/diagram` | Detects the stack or structure and checks or builds a diagram from a spec | `detect [--structure]`, `check <spec>`, `build <spec>`, `icons <name>...` | `diagram` |
| `/kaggle` | Runs a finished plan on a Kaggle GPU model, then reviews the result | `setup`, `plan <plan.md>`, `run <plan.md> [--via auto\|kaggle\|unified]`, `fetch`, `retry`, `status`, `stop`, `usage`, `review`, `learn` | `kaggle` |
| `/api-mode <mode>` | Switches Claude Code between the free unified router and the subscription; applies from the next session, running sessions keep their backend | `free`, `claude`, none (current mode) | none; needs `UNIFIED_API_KEY` in `~/.ai-dev-kit/.env` for `free` |
| `/kit` | This cheat sheet | optional: describe your situation | none |
| `/eta` | Shows the active task's recorded time estimate and checkpoint (read by `plan-first/eta.js`, answered by the help hook with no model call; without hooks the model restates it) | none | `plan-first` |
| `/format <name>` | Sets the response shape for the session, no script | `table`, `bullets`, `oneline`, `bool`, `reset` | none |


**Mod commands** (Claude Code): `/batch-stats` (from the `batch` mod) prints how many batched lookups ran. `/kit-usage` (from the `feature-usage` mod) switches feature-usage tracking on or off, turns the first-use notice on or off, and `/kit-usage report` lists which skills, commands and scripts were used and which installed ones never were.

**Skills by name** (Claude Code turns every installed skill into `/<skill-name> <free text>`, which loads it on purpose instead of waiting for the agent to match it):

| Group | Commands | Use when |
|---|---|---|
| Workflow | `/debug-protocol`, `/plan-first`, `/intent-capture`, `/interpretation-checkpoint`, `/handover` (the skill; `/pickup` and `/wrap-up` are its read and write commands), `/pre-commit`, `/pre-merge-gate`, `/session-budget`, `/agent-usage`, `/mode-kernel`, `/perf-audit`, `/e2e-scaffold`, `/role-session`, `/resolve-conflicts`, `/responsive-check`, `/optimize-assets`, `/version-bump` | the situation in each skill's description |
| Standards | `/coding-standards`, `/code-audit`, `/comment-style` | editing code, auditing, or changing comment level |
| Memory | `/memory-bank`, `/memory-gardener`, `/skill-ablation` | recording decisions, pruning notes, testing which skills are still needed |
| Setup and authoring | `/install-kit`, `/mod-setup`, `/mod-writer`, `/command-writer`, `/cli-writer`, `/skill-scope`, `/skill-writer` | installing the kit or mods, writing a skill or mod |
| Add-ons | `/project-context`, `/narrate`, `/personality`, `/diagram`, `/figma`, `/audit modern`, `/kaggle` | setting up that add-on |
| Stack and tools | `/shopify-toolkit-install`, `/mcp-manager`, `/system1-prefilter`, `/strata-css`, `/triforge` | working in that stack or setting up that tool |
| Claude models | `/claude-all-models`, `/fable-5-2`, `/opus-5-6`, `/sonnet-5-6`, `/haiku-5-5`, `/hooks-enforcement` | choosing or prompting a Claude model |
| OpenCode models | `/opencode-all-models` (holds all the per-model protocols) | choosing or prompting an open-weight model |

**Claude Code built-ins** (not part of the kit): `/help`, `/clear`, `/compact`, `/context`, `/model`, `/mcp`, `/plugin`, `/resume`, `/config`, and bundled skills such as `/code-review`, `/simplify`, `/security-review`, `/init`, `/loop` and `/schedule`. `/help` lists what your version has.

</details>

**Good to know**
- **What is reliable and what is not.** Mechanical layers (the git hooks, the mods, the scripts) always run; skills load by the model's judgment. In live runs on haiku and Sonnet the new skills triggered reliably, but `debug-protocol` did not always (it loaded in roughly 1 of 3 runs on a failing build; the `debug-nudge` mod raises that). `pre-commit` loaded in 30 of 30 haiku runs whenever there was something to commit. Treat the contract and the mods as the guarantee, and skills as the judgment layer.
- **New add-ons:** the `narrate` skill loaded on 6 of 6 prompts asking for spoken replies or dictation and the `personality` skill on 5 of 6 prompts asking to set up a persona (haiku), with no false trigger across 10 control runs.
- **Tested:** all script-backed kit commands (`/pickup` and `/wrap-up` included) ran in Claude Code (`/audit` was last re-checked at script level after its `--no-fail` change); `/audit` also runs in OpenCode. `/eta` is covered by unit tests; `/figma` is covered by unit tests only, not a live run — it's a plain instruction template, same shape as `/kit`. In OpenCode (1.18, free `glm-5.3-flash-free` model) a clean kit install answered with the `[CX]` marker and loaded the right skill on 3 of 3 prompts (`optimize-assets`, `resolve-conflicts`, `responsive-check`) with no skill on a control question. Skills by name were checked for `/debug-protocol` in Claude Code only; Codex was not run.
- **Free text vs options:** kit commands pass what you type to a script, so give them options, not sentences (`/audit focus on a11y` prints "unknown option"). Skills by name take plain sentences.
- **`compact.js` vs the `output-compact` mod:** same compaction engine. The mod does it automatically for every Bash and PowerShell call in Claude Code; `compact.js` is the manual version for OpenCode, Codex, or a project without the mod.
- **`prefilter-rank` mod:** automates `system1-prefilter`'s local-Laya narrowing after Grep/Glob (5-40 results) — adds a ranked read-order reminder, never removes a result. Loopback-only (`127.0.0.1`, checked in code, never the hosted-provider path), fails open if Laya isn't configured or reachable. If Laya is set up but not running, the first qualifying Grep/Glob starts it in the background (`laya-ctl.js start`, at most once per 5 minutes) and goes unranked; later ones are ranked. On CPU, Laya scores about 3 candidates a second (17 files in 5 to 6 s), so the ranking wait is up to 20 s; a GPU makes it near-instant. Needs the addon's local-Laya path already set up; `mod-setup` won't offer it before that.
- **Always-on checks do not need a command:** secrets, bad commit messages, destructive commands and standards violations are caught by the mods (Claude Code) and, if installed through `/githooks`, by git hooks (every tool).

## Optional AI tools: free and local MCP servers for any coding agent

One setup interview (`mcp-manager`) wires any of these into Claude Code, OpenCode, or another MCP client. **Models, runtimes, usage ledgers and keys live once in `~/.ai-dev-kit/` — never per project** — and each tool falls back to your normal flow when it is missing, rate-limited, or out of quota.

| Tool | What the agent gets | Runs | Cost | Verified |
|---|---|---|---|---|
| [`stitch`](skills/mcp/mcp-manager.stitch.md) | UI prototyping with [Google Stitch](https://stitch.withgoogle.com) (screens, variants, design systems) before any code is written | hosted | free for now, limited | live: generated a mobile screen and a Three.js 3D widget |
| [`local-vision`](skills/mcp/mcp-manager.local-vision.md) | `describe_image` — reads screenshots, diagrams and photos for models that cannot see (Qwen3-VL-2B via llama.cpp) | local CPU/GPU | free | real OpenCode; ~7–12 s per image on an 8-core CPU |
| [`image-gen`](skills/mcp/mcp-manager.image-gen.md) | `generate_image` for websites and apps: the free router (Unified API, FLUX today) → labelled placeholder | hosted | free, the router owns its quota | real OpenCode; the router with a real key under load |
| [`prefilter`](skills/addons/system1-prefilter.md) | `prefilter` — the local [Laya](https://huggingface.co/convaiinnovations/laya) decision model ranks candidate files/tests before the agent reads them in full | local | free | real OpenCode; 1–3 s per call after a ~15–20 s first start |

**Built so a free tool can never become a trap.** `image-gen` pauses the router for an hour after a quota or auth error, then serves clearly marked placeholders — and every pause and placeholder is reported to you as a notice, in the tool output and in `~/.ai-dev-kit/image-gen/notices.log`. Installers run a hardware preflight (CPU, RAM, disk, GPU) first, refuse installs the machine cannot hold, and pick CUDA/Vulkan/Metal builds only when the hardware warrants it, with automatic CPU fallback.

**Protocol.** The two local servers (`local-vision`, `image-gen`) speak both the MCP 2026-07-28 stateless protocol (no `initialize`; version and capabilities in each request's `_meta`; `server/discover`; `-32022` for an unknown version) and the older handshake, so existing clients keep working. Checked by `tests/mcp-protocol.test.js` (14 cases). The hosted `stitch` endpoint is Google's and follows whatever version Google serves.

**Honest status.** Developed and tested on Windows 11 with an 8-core CPU and no discrete GPU. The CUDA, Metal, discrete-GPU Vulkan and Linux/macOS paths are implemented but untested. Model and API facts carry a `verified:` date and are re-checked live at setup. Credits and licences for every model and service (Qwen, llama.cpp, Laya, FLUX.1, Gemini, Stitch, placehold.co) are in [CREDITS.md](CREDITS.md) and each server file; nothing third-party is bundled in this repo.

**Get started:** install the kit, then tell your agent *"set up MCP servers"* — [`mcp-manager`](skills/mcp/mcp-manager.md) asks which tools, which AI clients, and where to keep keys, then writes the configs (merging, never overwriting) and health-checks each one.

## Voice, narration and personas

Two opt-in add-ons, never installed by default. `narrate` reads Claude's replies aloud with an offline voice (Piper, or the optional KittenTTS 2) and costs no tokens; `personality` changes only the spoken wording unless a project opts in to the in-chat persona. Setup, voices, platforms and the VS Code buttons: [docs/voice-and-personas.md](docs/voice-and-personas.md).

## Claude Code mods (all twenty)

Mods are small, optional Claude Code plug-ins in [`mods/`](mods/). They run in code, so unlike skills they fire every time. Each one fails open (if it breaks, your work continues), none depends on another, and nothing in the kit needs them. The install offers each mod right after you choose the skill it pairs with (`--mods recommended` does the same without questions), and `node skills/meta/install-kit.cli.js mods --root <project> --mods recommended` adds them to a project that is already installed. A mod whose skill, standards or context code is missing is skipped with the fix, the skill a mod needs stays active instead of being archived, and the installer reports any enabled mod whose skill is later removed. You can still say `set up mods`; [`mod-setup`](skills/meta/mod-setup.md) reviews what each one touches first. Claude Code only.

| Mod | What it does | Kind | Needs or pairs with |
|---|---|---|---|
| `feature-usage` | Records which skills load, commands are typed and kit scripts run, one name-only row each in `~/.ai-dev-kit/usage/log`; adds `/kit-usage` (on, off, notify, status, report). Switchable at install (`--usage on\|off`) and in plain words Installing with `--usage on` installs and enables it for you. | observes only | `session-budget`'s `usage.js` for the report |
| `precommit-gate` | Gates `git commit` and `git push`: blocks leaked secrets, secret files, bad messages and `--no-verify`; warns once on stray files and debug leftovers | blocks | the `pre-commit` skill |
| `guard` | Denies edits to secret files, lockfiles and `.git`, and destructive commands (root-like recursive deletes, force push, deleting remote main, `reset --hard`, `clean -f`, publish, download piped into a shell); settings in `.claude/guard.json` | blocks | nothing |
| `state-audit` | After each edit of UI code, runs the free hidden-state scan and shows the model only the findings; an optional Gemini or Ollama reviewer reads only flagged files; a clean file adds nothing | reminds | the `implicit-state-audit` skill |
| `edit-check` | After each edit, runs syntax, ESLint, Stylelint and standards checks and shows the model only the problems; a clean file adds nothing | reminds | the `pre-merge-gate` skill |
| `standards-chain` | Denies the first edit of a file until its coding-standards chain has been read, and again after a compaction | blocks | the standards installed in the `coding-standards` skill folder |
| `style-guard` | Denies an edit that adds code comments while `comment-style` is `none` (tool directives and existing comments pass), and adds one short reminder at the first prompt, after a compaction and every 8th prompt: file mentions are markdown links with the short name as text, no comments, and Playwright for UI tests when the project has a Playwright config | blocks and reminds | the `comment-style` skill |
| `ui-cards` | Draws charts, a what-if card and table views from short fenced blocks in a reply, and a pass/fail strip with a bar chart under long test and build output. Adds a short format hint to the system prompt; in the kit's measurement answers used about 20% fewer output tokens (142 against 177 per answer, all correct) | draws, hints | nothing |
| `output-vault` | Keeps long Bash and PowerShell output in `~/.ai-dev-kit/vault` (files older than 3 days are removed at session start) and gives the model a digest of the head, tail and failures. When your next prompt names lines of that output, only those lines come back, once. With `log-db` installed it records which commands were long. Fails open | reduces context | nothing |
| `narrate-mod` | Reads each finished reply aloud at turn end by running the `narrate` add-on's `speak.js`, with a compact control tray above the prompt (play, pause, stop, speed, pitch, volume, voice). Sends nothing to the model; replaces the Stop hook, so use one or the other | observes | the `narrate` add-on |
| `debug-nudge` | One reminder at the first failed test or build, and one at the second failed fix, to stop editing and apply `debug-protocol`; also reads failure text hidden by pipes | reminds | the `debug-protocol` skill |
| `design-audit-offer` | After the second UI file edit in a project with a design doc or Figma context, one line asking the model to offer a UI/UX audit; never audits unasked | reminds | `ui-design` and `design-standards.md` |
| `gap-log` | Logs each `STANDARDS GAP: <what is not covered>` line an answer contains to `.claude/standards-gaps.jsonl` (time, session, gap), so the holes in the standards pile up for the maintainer. Adds no text to the answer or the context; fails open; stops at 1 MB. Add the file to `.gitignore` if you do not want it committed. | observer | none |
| `marker-guard` | Enforces AI-01: reads the Context code the install wrote to the protocol file (bare or in square brackets) and checks only the start of every reply, in code, with no model call; when it is missing, malformed, without the code, or carries a wrong or unexpected code, shows one warning line beneath it saying which (the marker shows the user the AI has not forgotten the project context); never fakes the marker | reports | the session-protocol file (`CLAUDE.md`/`AGENTS.md`) |
| `eta-nudge` | Reminds the agent to state a time estimate when a call is backgrounded, and every 10 minutes after the first 5 | reminds | the `plan-first` skill |
| `skill-hint` | Matches keywords in your prompt (code, no model call) and attaches one line naming skills that may apply, once per skill per session; an archived skill is named with the `/archive restore` command to run. On a perf prompt (slow, bundle, lighthouse, page weight) it also runs `perf-audit/weigh.js` once per session and attaches the table For `debug-protocol` and `plan-first` it also asks a local model (`skill-scope/semantic.js`) when the keywords miss, and attaches one role line per session. | hints and one read-only table, never moves a skill | the skills it names; `perf-audit` for the table |
| `learnings-inject` | Adds a skill's `learnings.md` to the Skill call result once per session, so the start-of-skill read needs no tool call | adds context | the skills' `learnings.md` step |
| `output-compact` | Shortens long Bash and PowerShell output before the model reads it; every failure line survives | rewrites output | the `session-budget` skill |
| `session-journal` | Keeps a script-written journal of one session outside the project (`~/.ai-dev-kit/sessions/`): the ask, files edited, commands run with secrets scrubbed, failures. After a compaction the summarizer is handed those facts; journals idle 5 hours or more are deleted when the next session starts. Not `handover.md`, which it never touches | logs, adds a digest at compaction | none |
| `aiignore-guard` | Keeps the AI out of files it should not read: the project's `.aiignore`, paths that belong to another role (`conflict-roles.json`: the active role's `out` list, or anything another role lists under `in`), the current task's scope (`/focus`, else the role's board row) and folders local Laya is confident the prompt does not need. The first touch of such a path is denied with the way in (rank the names with `prefilter`, then retry once); unscoped Grep and Glob results come back without ignored and out-of-role files | blocks | `.aiignore`; optional `conflict-roles.json`, role-session board, local Laya |
| `prefilter-rank` | Ranks Grep and Glob results (5 to 24 files) by relevance using the local Laya model, scoring each file's path plus a purpose line (first comment block or description), so low-relevance files can be skipped; local only, removes nothing; starts Laya itself on the first big Grep or Glob and waits up to 20 s for the ranking on CPU; silent when the files all score alike | reminds | the `system1-prefilter` add-on with local Laya set up |
| `web-search` | Answers a `WebSearch` call with a compact hit list: the `web-search` script sends the query to the free router's `/v1/search`, trims title, URL and a short snippet per hit in code (no model) and returns it. Any failure, no router key or a thorough search lets Claude's own search run unchanged | rewrites a tool result | the `web-search` add-on and `UNIFIED_API_KEY` |
| `web-digest` | Answers a `WebFetch` call with a short digest: the `web-digest` script fetches the public page with Obscura, trims it in code and asks the free router your question. Any failure, a private or loopback URL or a read-on request lets Claude's own fetch run unchanged | rewrites a tool result | the `web-digest` add-on and Obscura |
| `batch` | Adds the tool `mcp__batch__run`: up to 25 read-only lookups (Read, Glob, Grep, and a `Map` op giving path, line count and purpose per file) in one call, with reducers (`only`, `maxLines`, `count`, `header`, `symbols`, `headings`) that trim each result before the model sees it. Allows nothing but those four ops. Keeps a per-session savings count (`/batch-stats`). Measured on a 3-task test, 2 runs per cell: 28% fewer total tokens on Haiku 5.5, 34% on Sonnet 5.5, same correctness | adds a tool, trims results | none |

## Scripts and git hooks

Scripts are plain Node with no packages. They do the mechanical work (audits, commit checks, asset conversion, handover size, conflict scope) so the agent spends no tokens on it. Skills and commands call them, and you can run them yourself. The full table, and how `/githooks` installs git hooks for human commits: [docs/scripts-and-hooks.md](docs/scripts-and-hooks.md).

## Maintaining the kit

To update an install, clone the kit again and run `install-kit.cli.js update --library <path> --root <project>`. Your own edits to commands are never overwritten. The project signature, the company-standards folder and the rules for keeping this repository in sync: [docs/maintaining.md](docs/maintaining.md).

## Where things live, and how to turn things off

<details>
<summary><strong>Where things live, and how to turn things off: every file the kit writes</strong></summary>


| Thing | Where it lives | Scope | Turn it off |
|---|---|---|---|
| Skills and standards | `<project>/.claude/skills/` (the standards are inside `coding-standards/` there); parked skills in `<project>/.claude/archived-skills/` | one project | delete the folder, or `uninstall` |
| Company standards | `<project>/.claude/skills/coding-standards/company/` (your docs), plus a generated `INDEX.md`, a `company-standards` skill and a marked block in `CLAUDE.md`/`AGENTS.md` | one project | `company remove` (add `--purge` to delete your docs too) |
| Slash commands | `<project>/.claude/commands/` | one project | delete the file, or `uninstall` (removes the ones you have not edited) |
| The size check on `handover.md` and `learnings.md` | the `SessionStart` entry in `<project>/.claude/settings.json`, only if you merged the kit hooks | one project | `uninstall --remove-hooks`, or delete that entry. Archiving needs no hook: `/next` and `/archive` do it when you type them |
| Mods | installed by `mod-setup` into Claude Code | per user or per project | remove the plug-in with `/plugin` |
| Git hooks | `<repo>/.git/hooks/` | one repository | `node pre-commit/install-hook.js uninstall` |
| Narration hook, voices, settings | `~/.claude/settings.json`, `~/.claude/voices/`, `~/.claude/narrate.json` | this device and user, every project | `node speak.js --mute`, or remove the Stop hook |
| VS Code controls | `~/.vscode/extensions/ai-dev-kit.narrate-buttons-*` | this device and user | `node extensions/narrate-buttons/install.js --remove` |
| VS Code status counter | `~/.vscode/extensions/ai-dev-kit.kit-status-*` | this device and user | `node extensions/kit-status/install.js --remove` |
| Laya server (started by `prefilter-rank`) | `~/.ai-dev-kit/laya/`, about 2 GB of RAM while loaded, unloads after 10 minutes idle | this device, never per project | `node system1-prefilter/laya-ctl.js stop`, or remove the mod |
| Persona choice | `~/.claude/personality.json` (project override in `.claude/personality.json`) | user, or one project | `node inject.js --off` |
| MCP tools, models, keys | `~/.ai-dev-kit/` | this device, never per project | remove the MCP entry from your tool's config |
| Per-project lessons | `learnings.md` next to each skill | one project, git-ignored | delete the file |
| Project docs | `<project>/project-context/` | one project, git-ignored | delete the folder |

</details>

## Key ideas

- **Self-improving skills.** Every skill reads a `learnings.md` sidecar at start and appends one distilled lesson at end. Learnings are per-project (never committed here, never copied by the installer) — each project's copies adapt to that project.
- **Adaptive to change.** Skills that describe living things (Claude models, libraries, frameworks) carry staleness guards: verify against the live source, follow it over the skill text, log the correction.
- **Standards as law, gaps flagged.** The standards system is declarative and testable; where it is silent, the AI flags the gap instead of inventing a rule ([RULE AI-12](coding-standards/ai-standards.md)).
- **Response rules.** [RULE AI-17](coding-standards/ai-standards.md) makes file references clickable links where the tool renders them; [RULE AI-18](coding-standards/ai-standards.md) makes the answer's shape follow the data (a table for a comparison, one line for a single fact, a short answer to a yes/no question); [RULE AI-20](coding-standards/ai-standards.md) keeps the shell at the project root, so a stray `cd` cannot break the relative paths slash commands use.
- **Sequential by default, parallel when you say so.** The `role-session` skill coordinates multiple parallel AI sessions — Claude Code, OpenCode, or both (role charters, atomic `mkdir` file claims, a git commit token, session ids) and switches itself off in projects without the parallel structure.
- **Token-lean by design.** Skill descriptions are short, bodies stay lean with rarely needed detail in a companion file opened on demand, the installed `CLAUDE.md` stays under 2,000 characters, read-efficiency rules are part of the standards, and the `memory-gardener` skill prunes accumulated knowledge.
- **Intent before implementation, a self-check before handoff.** `intent-capture` pins down goal/constraints/done-when on ambiguous asks before any plan is made; `pre-merge-gate` re-checks a diff against the loaded standards before a commit or review handoff — both are prose protocols, not tool-specific.
- **Measured, not promised.** Where a claim has a number, the number and its sample size are stated: Haiku 5.5 running a written plan cost $0.049 against $0.581 for Sonnet 5.5 on six test plans (both passed all six); the audit script found the same lines as a model-led audit in 0.2 s with no tokens, where the model cost $0.026 and missed one file (one project, three rules); the output compactor shrank a verbose passing test log by 59% and failure output by about 0%. These are small samples from the author's own projects: indicative, not guarantees.
- **Claude Code enhancements stay optional and isolated.** Where a Claude Code-only mechanism (like hook-based enforcement in `hooks-enforcement`) can mechanically assist a rule, it lives under `skills/models/claude/` as an opt-in add-on — the underlying contract in `coding-standards/ai-standards.md` works the same with or without it, on any tool.

## How the kit fits together

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagram/kit.dark.svg">
  <img src="docs/diagram/kit.light.svg" alt="The installer copies standards, skills and mods into a project; meta skills build the add-ons and commands.">
</picture>

Drawn by the `diagram` add-on from [`docs/diagram/kit.spec.json`](docs/diagram/kit.spec.json): edit the spec, then run `node skills/addons/diagram.cli.js build docs/diagram/kit.spec.json`.

## Repository layout

<details>
<summary><strong>The folder tree, annotated</strong></summary>


```
skills/
  README.md        ← catalog + install instructions (start here)
  models/          ← per-model protocols + fleet routing (claude/ lineup + Claude Code hooks, opencode/ open-weight)
  workflow/        ← intent capture, planning, handover, debugging, budget, commits, pre-merge checks, perf, agent-usage discipline, session-mode gating, parallel sessions, e2e scaffolding
  standards/       ← the coding-standards enforcement skill
  memory/          ← repo-committed memory, knowledge gardening, periodic skill ablation
  stack/           ← Shopify (live-pulled from Shopify's own toolkit, never forked)
  libraries/       ← skills for the author's own libraries (strata-css, triforge)
  meta/            ← skill-writer (quality bar), install-kit (installer), skill-scope (pin/archive/addon classification)
  addons/          ← opt-in, user-opted capabilities, never installed by default (system1-prefilter + local Laya, project-context, narrate, personality, blender, diagram, invariants, figma-code, modern-web, web-search, web-digest)
  mcp/             ← opt-in MCP servers: mcp-manager + one companion per server (stitch, local-vision, image-gen)
  commands/        ← opt-in slash-command templates (/audit [code|security|state|stale|invariants|modern|plan], /commit-check, /githooks, /pickup, /wrap-up, /next, /eta, /resolve-conflicts, /responsive-check, /optimize-assets, /version-bump, /perf, /e2e, /test, /untrack, /ctx, /figma, /diagram, /kaggle, /archive, /archive restore, /kit and a few more); each runs a kit script or is a plain instruction template (/eta, /kit)
mods/              ← optional Claude Code mods (precommit-gate, guard, edit-check, debug-nudge, standards-chain, style-guard, ui-cards, output-vault, narrate-mod, output-compact, prefilter-rank, batch, eta-nudge, design-audit-offer, marker-guard, gap-log, learnings-inject, aiignore-guard, skill-hint, session-journal, feature-usage, state-audit, web-search, web-digest), a local marketplace; each wraps a tool-agnostic script from a skill, a loopback-only local call (prefilter-rank), or a few pure rules (eta-nudge)
extensions/        ← optional VS Code extension (narrate-buttons): footer tray, sidebar and Play button for narration and persona; `node extensions/narrate-buttons/install.js`
                   ← and kit-status: status-bar counter and first-use flash for kit features; `node extensions/kit-status/install.js`
tests/             ← tests for the kit's scripts (node tests/<name>.test.js) plus real captured logs under fixtures/
migrations/
  RENAMES.md       ← skill rename ledger — install-kit reads it to migrate old installs (never delete)
coding-standards/
  index.md         ← system map: layers, reading order, file-to-role mapping (start here)
  *-standards.md   ← global rules per discipline (css, html, js/ts, git, seo, a11y, qa, ai, …)
  */               ← file-role partials per discipline
  frameworks/      ← framework additions/overrides (astro, bootstrap, strata-css)
  tooling/         ← lint configs enforcing the machine-checkable rules
  CLAUDE.example.md← session-protocol template — wire into CLAUDE.md (Claude Code) or AGENTS.md (OpenCode)
```

The documentation website is not in this tree. It lives on the separate `site` branch (see below), so a normal clone of this repo does not check it out.

</details>

## The documentation website

The docs site is at [ai-dev-kit-docs.vercel.app](https://ai-dev-kit-docs.vercel.app). Its source is on the separate `site` branch, so a clone of `main` has no site files. How to work on it: [docs/doc-site.md](docs/doc-site.md).

## Recent additions

<details>
<summary><strong>Latest changes, newest first (older ones are in CHANGELOG.md)</strong></summary>


The latest changes, newest first. Every older change is in [CHANGELOG.md](CHANGELOG.md).

- **Standards live inside a skill, and the clone can be deleted.** The standards now install into the `coding-standards` skill folder (`.claude/skills/coding-standards/`), so a project has no top-level standards folder. Installed files name the standards by short paths, and no installed file got longer. Clone the kit into the project, install, then delete the clone ([install](#install-into-a-project)).
- **A `CLAUDE.md` under 2,000 characters.** The generated session file went from about 5,400 characters to under 2,000: unfilled template rows are left out, each rule is stated once and the AI standard carries the detail. The template carries a budget note so it stays small as add-ons are added. Always-on cost fell 27% to 37% across the three profiles ([measured](#what-an-install-costs)).
- **Installs create what a skill needs.** With `handover` installed the installer creates an empty `handover.md`; with the `project-context` add-on it creates the `project-context/` and `findings/` folders. The lean start parks skills in `archived-skills/` (the old `skills-archive/` name still works on existing installs).
- **`install-kit.cli.js probe`.** A read-only command that reports the tool, stack signals, script standard and context-code candidates of a project as JSON, so the install conversation asks instead of investigating. The pairing hints it prints live in `install-kit.pairs.json`.
- **`code-audit` loads at half the size.** Waivers, rule switches, the `.aiignore` details and known limits moved to a `reference.md` the skill opens only when needed (10.3k to 5.2k characters on load).
- **Merged commands.** `/audit` takes a kind (`code`, `security`, `state`, `stale`, `invariants`, `modern`, `plan`) and `/figma` takes a variant (`code`, `code|kit`, `kit`), replacing a dozen single-purpose commands. The installer writes each merged command with only the kinds you installed.
- **Spoken persona.** With a persona chosen, a local model (Ollama) rewrites each reply only for speech; the chat text and the token count are unchanged. The in-chat persona is opt-in per project.
- **Smaller kit.** Removed: the `budget-ledger` mod and its report script (the numbers it logged are already in Claude Code's own transcripts, which `meta/usage-mine.js` reads), the `media-harness` and teardown add-ons, and the `astro-page` and `threejs-scene` skills. `session-budget` keeps `compact.js` (used by the `output-compact` mod) and `usage.js` (the feature-usage report).
- **Smaller additions.** `/untrack undo` and `show --all`; `version-bump` stamps `?v=` on local script and link tags (`bump.js link|script|all`, the value comes from `versioning-standards.md`, existing tags or `package.json`); `/ctx init|analyze`; `mcp-scope` keeps the list of MCP servers in `~/.ai-dev-kit/mcp/servers.json` and registers them per project.

</details>

## Frequently asked questions

**What is an agent skill (`SKILL.md`)?** A markdown file with a short description of when it applies and the steps to follow. The agent reads the description, and loads the file only when a task matches. Every skill here is one such file.

**Which AI coding tools does it work with?** Claude Code natively, plus OpenCode, Codex, Antigravity and any agent that reads markdown instructions. The installer detects the tool and puts the skills and the session file where that tool actually reads them (`CLAUDE.md` or `AGENTS.md`).

**Does it install packages or touch my code?** The core installer copies markdown files only and never edits your code. The audit script, the Claude Code mods and the add-ons are optional and run only when you choose them. The `narrate` add-on is the one place that installs software (Piper through pip, two voice files of about 63 MB each), and only after it tells you the download size and you agree.

**Can I use only the standards, or only the skills?** Yes. The standards install inside the `coding-standards` skill, and a project that wants them enforced during a session installs that skill with them, because it is what loads the chain.

**How is this different from a prompt library?** Skills load on a trigger instead of sitting in every prompt, they record lessons per project, the standards are testable rules with wrong/right examples, and a script audits a codebase against them.

**How do I update an install?** Clone the kit again (or pull your copy) and run `install-kit.cli.js update --library <path> --root <project>`. It refreshes every installed skill. Commands you edited are kept; edits inside skill and standards files are overwritten, so back them up first.

**Can Claude read its answers aloud?** Yes, with the opt-in `narrate` add-on: a Stop hook sends each reply through Piper, an offline text-to-speech engine, on your machine. It uses no tokens and no cloud service. See [Voice, narration and personas](#voice-narration-and-personas).

**Can I change how Claude words its answers for my skill level?** Yes, with the opt-in `personality` add-on: six personas (female and male at novice, mid and professional level), or your own. It changes wording only, never facts or code, and adds about 150 to 190 tokens per session in a project that opted in to the in-chat persona (by default it changes only the spoken text and adds none). In tests on Haiku and Sonnet it answered as correctly as no persona.

**How many tokens does the kit add to every session?** About 2,200 tokens for the lean install (13 pinned skills), about 2,800 for the default one and about 4,400 with every skill kept active, which includes a `CLAUDE.md` of under 2,000 characters (estimates, [see how they were measured](#what-an-install-costs)). Skill bodies load only when used, the standards load only for the file being edited, and slash commands cost nothing until you type them.

**Can I control narration with on-screen buttons instead of hotkeys?** Yes. `node extensions/narrate-buttons/install.js` adds a footer tray, a sidebar and a Play button to VS Code. See [Voice, narration and personas](#voice-narration-and-personas).

**Is it free?** Yes, MIT licensed. Optional tools state their own limits: some run locally for free, hosted ones have free tiers or need billing.

## Contributing and support

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). If the kit saves you time or tokens, a star helps other people find it.

## License

[MIT](LICENSE). Third-party models, services and borrowed ideas are credited in [CREDITS.md](CREDITS.md). The license's "software" wording legally covers this collection of markdown skills, standards, and configs — use, adapt, and redistribute freely with attribution.
