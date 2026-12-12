# CLAUDE.example.md

This is a template for your project's session-protocol file, which must sit at the
project root under the name your coding tool auto-loads: `CLAUDE.md` for Claude Code,
`AGENTS.md` for OpenCode and other agents.md-convention tools. (This template's
filename is historical; its body is tool-neutral.) Copy it there, then fill in the
project-specific values.

Do not rename or move this file — it is a template only. The active file must be the
tool's own instruction file at the project root. This file has no effect on its own.

Budget: the installed result is read every session, so it stays under 2,000 characters
(about 1,900 with every section). Put new rules in `coding-standards/` or a script, not here.

---

# [CLAUDE.md | AGENTS.md] — [Project Name]

## Session Start

1. Begin every response with `[CX <Context code>]` (`[CX]` if none); the first also says standards are not yet loaded. A missing token means lost context: restart.
2. On the first turn that touches a file, read `coding-standards/index.md`, then treat the standards below as loaded. Chat-only turns skip it.

## Active Standards

| Standard | File in `coding-standards/` |
|---|---|
| CSS standard | `css-standards.md` |
| HTML standard | `html-standards.md` |
| Script standard | `[js-standards OR ts-standards OR js-and-ts-standards].md` |
| Git standard | `git-standards.md` |
| Versioning standard | `versioning-standards.md` |
| SEO standard | `seo-standards.md` |
| Performance standard | `performance-standards.md` |
| Accessibility standard | `accessibility-standards.md` |
| QA standard | `qa/index.md` |
| Design standard | `design-standards.md` |
| UI standard | `ui-standards.md` |
| AI standard | `ai-standards.md` |
| Framework | `coding-standards/frameworks/[framework].md` (remove if not applicable) |
| CSS Framework | `coding-standards/frameworks/[bootstrap OR other].md` (remove if not applicable) |

## Project-Specific Context

| Property | Value |
|---|---|
| Context code | [2–4 chars you choose, e.g. `X7` — letters+digit, not a common string like `OK` or `007`; or `none`] |
| Framework | [e.g. Astro 6.4.8 / Next.js / None] |
| CSS framework | [e.g. Bootstrap 5 / None] |
| Script standard | [JS only / TS only / JS + TS combined] |
| CSS token prefix | [e.g. `--ex-` / `--ct-` / `--my-`] |
| Selector signature | [e.g. `ex-` / `ct-` / `my-`] |
| Token file | [path to your variables/token CSS file] |
| Global stylesheet | [path to your main CSS file] |
| Entry scripts | [paths to your page entry scripts] |

## AI Behavioural Contract

- No restating the task, trailing summaries or filler; comments follow `comment-style` (default none)
- Shape follows the data: table for 2+ items with 2+ attributes, else one line (AI-18)
- File references are markdown links (AI-17); reuse existing CSS tokens (AI-19); stay at the project root, no `cd` (AI-20)
- A task over 5 minutes: one line first with a range ("~8-12 min")
- No invented rules: flag gaps. Token efficiency and correct results first; no Agent tool unless asked; ask before any agent, and a plan lists its agents (`agent-usage`)
- Full rules: the AI standard above

## Skill Triggers

| Before | Load skill |
|---|---|
| committing | `pre-commit` |
| saying done | `pre-merge-gate` |
| an unclear failure | `debug-protocol` |
| a 3+ file task | `plan-first` |

## Parallel-Session Coordination

Read `handover/PROTOCOL.md` before claiming or resuming parallel work; never touch shared or locked files outside it.

Project state: `handover.md`.
