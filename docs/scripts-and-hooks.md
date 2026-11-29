# Scripts and git hooks

What every script does and how to set up git hooks. Back to the [README](../README.md).

Scripts are plain Node (no packages) that do the mechanical work so the agent does not spend tokens on it. Skills and commands call them; you can also run them yourself with `node <skill-root>/<skill>/<script>.js`.

| Script | What it does | Command |
|---|---|---|
| `code-audit/audit.js` | Counts violations of 47 script-checkable standards rules across a whole project and lists `file:line`; `--list` shows every rule | `/audit` |
| `pre-commit/check.js` | Staged-diff checks: secrets, secret files, stray files, debug leftovers, message format, `project-context/` files | `/commit-check` |
| `pre-commit/install-hook.js` | Installs `check.js` as real `pre-commit` and `commit-msg` git hooks, so human commits and tools without mods are checked too (`install`, `uninstall`, `status`) | `/githooks` |
| `untrack/hide.js` | Local-only hide and show: `skip-worktree` for tracked files, a marked block in `.git/info/exclude` for untracked ones; manual, never commits | `/untrack` |
| `pre-merge-gate/edit-check.js` | Per-file checks (syntax, lint, standards); also used by the `edit-check` mod | by the mod |
| `pre-merge-gate/scope.js` | The areas a change reaches (css, markup, script, plus security by path), the audit findings on the changed lines, and whether a reviewer is needed. No model call | `pre-merge-gate` |
| `session-budget/compact.js` | Shortens long command output without dropping a failure line | the `output-compact` mod, or by hand |
| `plan-first/delegate.js` | Runs a written plan on a cheaper Claude model in one headless call and prints a compact result | by the skill |
| `resolve-conflicts/scope.js` | Lists the conflict set with a side legend and checks role scope | `/resolve-conflicts` |
| `responsive-check/probes.js` and `measure.js` | Plans viewports from your breakpoints, then measures layout problems in a browser (Playwright) | `/responsive-check` |
| `optimize-assets/convert.js` | Finds heavy assets, converts (webp, avif, jpg, mp4, woff2, and more), compresses and pre-compresses them; originals are never touched | `/optimize-assets` |
| `readme-writer/audit.js` | Checks a README's links, "N skills, mods, commands" claims, flags, measured claims and size against the repository; never edits it | the `readme-writer` skill |
| `implicit-state-audit/scan.js` | Deterministic hidden-state scan with a file-hash cache; also used by the `state-audit` mod and `/audit state` | `/audit state`, the mod |
| `plan-first/reviewer.js` | Asks the models the project allows (Ollama, Kaggle, Unified API), in a fixed order, to review one file; fails open; only when `.claude/ai-backends.json` lists one | the `state-audit` mod |
| `modern-web/cli.js` | Runs Chrome's modern-web-guidance `legacy-scan` (pinned 1.0.0, via npx), filters vendor files, caches 24 hours and prints a short table; needs Node 22 | `/audit modern` |
| `web-digest/cli.js` | Fetches one public page with Obscura (text), trims it, asks the router one question, prints a JSON line with a short answer; exit 2 and a `skip:` line on any failure | the `web-digest` mod, or by hand |
| `web-search/cli.js` | Sends one query to the router's `/v1/search`, drops tracking parameters and duplicates, cuts each hit to a short snippet, prints a JSON line; exit 2 and a `skip:` line on any failure | the `web-search` mod, or by hand |
| `kaggle/cli.js`, `kaggle/worker.py` | Plan lint, prompt assembly, push/poll/fetch of a Kaggle GPU job (or, with `coding` allowing it, the same prompts on the Unified API from this machine), staging and local gates, GPU-hours ledger; the worker runs the tasks on qwen3-coder | `/kaggle` |
| `plan-first/goldfish.js` | Builds the plan bundle and the five goldfish stage prompts (outside the project), prints the subagent dispatch, or runs the stages on the allowed outside models | `/audit plan` |
| `plan-first/dupe.js` | Copies a marked block into other files with per-file literal slot values (plain Node, edits only the targets) | `/dupe` |
| `version-bump/bump.js` | Bumps a `package.json` version and inserts the matching `CHANGELOG.md` entry, scoped to the whole project, one group, or one package | `/version-bump` |
| `perf-audit/weigh.js` | Static payload weigh-in of a build: JS/CSS totals with gzip, chunks over 150 KB, images over 200 KB, PNG/JPEG without a modern sibling, fonts and `font-display`, blocking scripts, lazy and LCP attributes, unhashed names | by the skill |
| `test-run/cli.js` | Runs the test command, digests the log (a green 70-test run: 96,993 chars to about 40), groups failures by cause, optional condense chain local, then `LOCAL_LLM_URL`, then the Unified API (only if the project lists it under `tests` in `.claude/ai-backends.json`), then one Claude subagent (haiku or sonnet low; anything higher asks first; opus and fable never unprompted), and a `gate` mode for a Stop hook | by the skill and `/test` |
| `e2e-scaffold/init.js` | Detects the stack (framework, port, package manager, Playwright), writes the config, fixtures and smoke test from the templates, wires `package.json` and `.gitignore`; refuses to re-scaffold | by the skill |
| `security-audit/recon.js` | Recon inventory with `file:line`: routes, auth markers, data stores, env reads, outbound calls, dangerous sinks, masked secret-looking strings, obvious things | by the skill |
| `memory-bank/index.js` | `check` finds unindexed entries, dead index lines and over-long entries in `memory-bank/`; `rebuild` rewrites `INDEX.md` keeping every hook; `init` creates the folder | by the skill |
| `shopify-toolkit-install/get.js` | Shallow-clones Shopify's toolkit to scratch, copies chosen skills into the routed skill root, writes the snapshot note, prints the telemetry notice (never applies the opt-out) | by the skill |
| `skill-ablation/archive.js` | Moves the session file, skill roots, commands and the hooks block into `.ablation-archive/<date>/` with a manifest; `restore` brings all or named skills back | by the skill |
| `handover/size.js` | Reports a `handover.md` over 120 lines or with stacked session sections, and a `learnings.md` over 30 bullets; silent when within limits | `/wrap-up`, and a Claude Code session-start hook |
| `skill-scope/auto.js` | Archives the per-session-archivable skills and restores the ones a task names (trigger words in `triggers.json`; a finished theme locks `ux-theory` to expansion phrases) | `/next`, `/archive`, `/wrap-up` (archiving is user-triggered only; no hook moves a skill) |
| `skill-scope/auto.js pickup` | Prints the queued task with what its mode means, the handover verbatim and the archived-skills report; `apply --require-task` also writes the `## Next task` and `## Skills` lines | `/pickup`, `/next` |
| `skill-scope/role.js` | Lists the twelve job roles, shows a role's loadout or applies it; also resolves a role from prompt words for the `skill-hint` mod | `/role` |
| `skill-scope/semantic.js` | Asks a local model whether `debug-protocol` or `plan-first` fits a prompt when the keywords miss | `skill-hint` mod |
| `role-session/claim.js` | Session ids, role claims, atomic file claims and the git token for parallel sessions | `role-session` |
| `mcp-manager/config.js` | Adds an MCP server to a tool's config, merging only that entry, and pins its MCP-first line into `CLAUDE.md` or `AGENTS.md` | `mcp-manager` |
| `invariants/cli.js` | `run`, `probe`, `stale` and `stamp` for rules that must be able to fail | `/audit invariants` |
| `handover/draft.js` | The mechanical half of a handover: header line, commits since the last one, uncommitted files, existing next task, size check, optional session-journal facts | `/wrap-up` |
| `session-budget/usage.js` | Feature-usage switch and report: `on`, `off`, `notify on\|off`, `status`, `report [--days N] [--all-projects]`, `reset --yes`; reads the log the `feature-usage` mod writes and lists installed features never used | `/kit-usage` |
| `skill-scope/device.js` | Read-only machine scan: RAM, disk, GPU, Python, ffmpeg, Laya, local-vision, Ollama, Kaggle (presence only, never reads credentials); Have / Missing / Next table and a preset with download sizes | `node <skill-root>/skill-scope/device.js`, `install-kit` last step |
| `skill-scope/backends.js` | Read-only check of what answers on loopback right now: Ollama, LM Studio, llama.cpp, Laya and the free router (model names, counts, web-search readiness) plus API key NAMES only; also shown as rows in `node <skill-root>/skill-scope/device.js` | `node <skill-root>/skill-scope/device.js`, by hand |
| `skill-scope/kit.js` | Keyword scorer: prints the single best command for a situation. With no words it writes the detailed command table (only the commands installed here) to an HTML file and prints one link; `--text` prints it as columns, `--open` opens the page, `--list` the short markdown table | `/kit` |
| `skill-scope/auto.js run` | Restores an archived skill, then runs its script; the six commands for archivable skills call it | `/audit`, `/audit stale`, `/version-bump` and three more |
| `memory-gardener/stale.js` | Lists memory and handover bullets that name deleted files (report only) | `/audit stale` |
| `misfire-log/append.js` and `report.js` | Logs a skill or mod that should have fired but did not; ranks repeat offenders | by the skill |
| `meta/usage-mine.js` | Zero-token retry miner: reads your Claude Code transcripts (and the `feature-usage` log when present) and ranks skills by loads, sessions with a retry after the load, and median session tokens; prints counts only, never prompt text | by you: `node skills/meta/usage-mine.js [--days N] [--out file]` |
| `meta/ab-gate.js` | Per-task A/B gate: accepts a candidate only if its mean beats the baseline and no single task got worse; pure arithmetic over two score files | by you, before shipping a skill or script change |
| `project-context/scan.js` and `layout.js` | Tracks which project docs changed; creates and checks the `project-context/` and `findings/` folders | `/ctx` |
| `figma-code/run.js` | Converts exported Figma SVG files to code (the script variant needs no model) | `/figma` |
| `diagram/cli.js` | Detects a stack or structure and builds or checks a diagram from a spec | `/diagram` |
| `skill-scope/api-mode.js` | Switches Claude Code between the free router and the subscription | `/api-mode` |
| `install-kit/cli.js` | Installs, updates, uninstalls, archives/unarchives skills and merges git hooks — the mechanical half of the installer; asks a plain numbered-menu question for any flag left out outside Claude Code (no package install needed) | by the installer |
| `install-kit/verify.js` | Re-checks an install on disk before it is reported done | by the installer |
| `narrate/speak.js`, `setup.js` | Narration and installer ([reference](#voice-narration-and-personas)) | the VS Code controls |
| `personality/inject.js`, `setup.js` | Persona injector and installer | `node inject.js` |
| `system1-prefilter` scripts and the MCP servers | Local decision model, image reading, image generation ([MCP tools](#optional-ai-tools-free-and-local-mcp-servers-for-any-coding-agent)) | by tool |

**Git hooks.** `/githooks` (or `node pre-commit/install-hook.js install`) writes two hooks into your repository: `pre-commit` runs `check.js --staged` and fails before the editor opens on secrets or secret files, and `commit-msg` adds the message-format check. Only BLOCK findings fail a commit; warnings print and pass. A missing `node` never blocks a commit. `git commit --no-verify` skips hooks, which the `pre-commit` skill forbids. An existing hook of yours is never overwritten without `--force`, and `--force` keeps a copy.
