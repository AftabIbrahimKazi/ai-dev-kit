---
name: code-audit
description: Whole-project or folder cleanup, audit or retrofit, "find all violations of ...". Load BEFORE reading files; it runs a script.
compat: node
---

# Code Audit — Count First, Read Only What Is Flagged

A project-wide hunt for violations by grepping and opening files spends tokens on searching. `audit.js` does the search in one run and prints a few dozen lines. You spend tokens on judging and fixing.

It does not replace review. It replaces the searching. Rules a script cannot check stay with you (see "Not covered").

## Learnings
Apply `learnings.md` if the `learnings-inject` mod supplied it (never search). At end, add one dated bullet only for a new, non-obvious lesson (a false-positive pattern met, an ignore that was needed, a rule the audit missed); merge, don't duplicate.

## Run it
`node <skill-root>/code-audit/audit.js` from the project root (or `--cwd <dir>`). It works in any tool that can run Node.

| Need | Command |
|---|---|
| Overview | `audit.js` |
| One standard | `audit.js --standard css,html` (also `js ts a11y seo perf git version ui dev`) |
| Only what you changed | `audit.js --changed`: findings on lines changed since HEAD, so old debt is not touched unasked |
| Part of the tree | `audit.js src/components` |
| Every hit of one rule | `audit.js --rule css-14` (`--context` adds the source line, `--limit N` raises the 200 cap) |
| Leave out third-party code | `audit.js --ignore 'vendor/**'`, a line in `.aiignore` (gitignore-style, e.g. `vendor/`), or `ignore` in `.claude/code-audit.json` |
| See what is and is not checked | `audit.js --list` |
| Track progress | `audit.js --baseline` once, then plain `audit.js`; exit code 1 only if a count rose |
| Keep a history | `audit.js --save` writes `audits/audit-<UTC time>.md` and prints what is new, still open, resolved or reopened since the last report. Findings outside this run's scope show as not rechecked, never resolved; totals are compared only for the same scope. Never overwrites; `audits/` is yours to commit or ignore |

## Colour contrast (A11Y-09)
Set pairs in `.claude/code-audit.json`: `{"contrastPairs": [{"fg": "--color-text", "bg": "--color-surface", "min": 4.5}]}`, or `"contrastPairs": "auto"` to check every text token against every surface and background token (tokens named inverse, on-, disabled, placeholder, overlay or scrim are skipped). The check reads the token file, follows `var()` chains, and tests light mode and dark mode (`prefers-color-scheme: dark`, or a selector containing "dark"). Hex, `rgb()`, `hsl()` and `oklch()` are understood; a token with alpha, `color-mix()` or `light-dark()` is reported as `a11y-09-skip` (info), never silently passed. A failing pair is `a11y-09`, a hard per-edit rule that cannot be waived. Use 3 for large text and interface parts.

## Cleanup workflow
1. Run the overview. If it prints a `hint:` line for a vendor-looking folder, confirm with the user that it is third-party, then rerun with `--ignore`.
2. Run `--baseline`.
3. Work one rule at a time, starting with the cheapest to fix. `--rule <id> --context` gives the file, line and source. Open only those files.
4. Rerun the overview after each batch. The counts are the progress report.
5. Report what is left as `rule: count`, not prose.

## Kinds of finding
- **rule**: a violation of a standard. Fix it, or tell the user why it stays.
- **review**: a heuristic candidate (commented-out code, listeners with no cleanup, an `as` with no comment, `classList` for state, `outline: none`). Judge each one; many are fine.
- **info**: a count only. `<style>` blocks are allowed by css RULE 08 and H-02. They are a violation only for CSS driven by JS state (css RULE 21) or when the project forbids them (Strata SC-03: set `"styleBlocks": "forbid"`).

## Reference (read only when needed)
- `.aiignore` lists code to leave alone; do not read it up front. Details, waivers (`DEVIATION:`), UI and slop rule switches, strict mode and known limits: `reference.md` in this skill's folder.

## Rules for the model
1. **Judgement fixes go to the user.** An `!important` often hides a specificity conflict. A hardcoded colour may need a token that does not exist yet. Per AI-12, say "the standards do not cover X" instead of inventing a rule.
2. **Do not bulk-fix by script.** Fix by hand, or by a small reviewed change per rule. Rerun the audit to prove it.
3. **Third-party code is not the project's debt.** Ask before fixing anything under a vendored, generated or framework folder.
4. **Per-file edits still go through `edit-check`.** This skill is for whole-tree work. The `edit-check` engine runs its small per-edit subset from this same engine.

## Not covered (read the standard and the code instead)
`audit.js --list` prints the full list. In short: naming conventions, variables-store-values-only, gradients, framework-first, selector signatures, import order, function size, async error handling, contrast, focus management, ARIA meaning, unused CSS and JS, Core Web Vitals, and the git and versioning rules that describe workflow (branch flow, pull before push, bump at push time).
