# Code Audit — reference

Read only when a waiver, a rule switch, `.aiignore` or a limit matters.

## Waivers, UI rules and strict mode
- **`DEVIATION: <rule id> <reason>`** in a comment waives that rule on its own line and the next. It is counted (`dev-count`), a waiver that matches nothing is `dev-stale`, and one with no reason, an unknown rule or an accessibility or security rule is ignored and reported as `dev-invalid`.
- **UI rules (`ui-*`)** check `coding-standards/ui-standards/` rules a script can verify (button labels, vague messages, `role="menu"` in `<nav>`, tables without `<th>`, cookie flags, PWA manifest, native select/date inputs, password autocomplete, split one-time-code boxes, confirm-password fields, autoplay without muted, no skip link). Run only where `coding-standards/ui-standards.md` exists, or with `"ui": true` in `.claude/code-audit.json`.
- **UI-BTN-19 (`ui-btn-19`)** runs only with `"agentReady": true` in `.claude/code-audit.json` (set by `install-kit --agent-ready`).
- **Slop rules (`slop-01` to `slop-04`)** run only with `"slop": true` in `.claude/code-audit.json`: section banner comments, comments that narrate history or the task, hedge or sales words in comments, and numbered or vague names (`data2`, `temp`). All review-level and script-only. What a script cannot judge, a comment that restates the next line or a defensive check the types rule out, stays a read-through of the diff.
- **Strict mode:** `{"strict": true}` in `.claude/edit-check.json` makes the edit hook say findings are hard rules, and the pre-commit check blocks a commit that adds one. Old code never blocks. `{"scope": "changed"}` there limits the per-edit check to changed lines.

## The ignore list (`.aiignore`)
It lists code the AI should leave alone (generated, vendored, large fixtures). The audit skips those files silently; `--json` reports how many (`aiIgnored`).
- **Do not read `.aiignore` up front.** Knowing it exists is enough.
- **Only when stuck** (a symbol, import or bug that must live in an ignored file): read `.aiignore` once, list the files under the matching paths with `Glob` (names only), then call the `prefilter` tool (Laya) with the task and those names plus a first line of each. Open only what it ranks first. Laya is a hint, not proof; verify before editing.
- Never edit an ignored file without telling the user.
- With the `aiignore-guard` mod installed this is enforced: the first `Read`, `Edit`, `Write`, `Grep` or `Glob` that names an ignored path, or `Bash`/`PowerShell` command that mentions one, is denied with these steps, and retrying the exact same path or command once goes through. Unscoped `Grep` and `Glob` results come back without the ignored files, plus one line saying how many were hidden. Shell detection is a word-level heuristic, so a path built from a variable gets through. Without the mod, only the audit honours `.aiignore`.
- The mod adds three narrower layers on the same deny-once rule, each unlocking the whole top-level folder after one denial: paths that **belong to another role** (`conflict-roles.json`: the active role's `out` list, or anything another role lists under `in` that the active role does not, so a folder another role made is covered the moment its role lists it; the role is read from a prompt like "you are the frontend dev", from `AI_ROLE`, or from role-session), the **current task's scope** (`/focus src/styles`, else the role's `handover/board.md` Files cell) and **folders local Laya is confident the prompt does not need**. They apply to direct reads, edits and named searches only, never to `Bash`. Laya is optional: without it that layer does nothing. `/focus off` clears a scope.

## Known limits
- Checks are regex based, not parsers. They skip comments (including `//` in SCSS, Sass and Less, and Liquid `{% comment %}`), strings and JSX prose between tags, but code built inside template strings or generated at runtime is invisible to them.
- Liquid templates are audited like other markup; `{% style %}` and `{% stylesheet %}` count as style blocks.
- The version pack skips a `package.json` with `"private": true` (an app that is never published). The g-05 branch rule skips the standard's permanent branches (`main`, `beta`, `test`, `dev`) and `master`/`develop`.
- Page rules (title, description, canonical, og:title, one `h1`, one `main`, heading order, head scripts) only run on `.html` and `.astro` files that contain their own `<html>`. Layouts and partials are not judged.
- `== null` counts as a violation of TS-11 / JS-10, because the standard has no null exception.
- Git rules read the last 200 commits (`--commits N`). The 50-character limit is measured on the whole header line (type, scope and summary), the same as `pre-commit`'s `check.js`.
- Files with a generated header ("Do not edit", "@generated"), generated or minified names, or very long lines are skipped and counted in the first line. `--skipped` lists them and `--include-generated` audits them anyway.
- Counts are occurrences, not lines. Two on one line count twice.
- Measured once (2026-10-09, one Shopify theme, rules js-09, js-10, js-03, Haiku 5.5 with Read/Grep/Glob against `audit.js`): same files and same lines, except the model missed one file (12 `console` calls). Script: 0.2 s, no tokens. Model: $0.026, 30 turns, 17k output tokens. One project and three rules is thin evidence; the heuristic rules (`review`) have no such comparison yet.
