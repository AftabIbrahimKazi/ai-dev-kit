---
name: session-budget
description: A command prints 150+ lines of output, or the user asks which kit features were used or not used. Load BEFORE running a noisy command or reporting usage.
---

# Session Budget: Two Scripts

Claude Code tracks token use and compacts the conversation itself (`/usage`, `/context`, `/compact`); this skill adds only what it does not do.

## Learnings
Apply `learnings.md` if the `learnings-inject` mod supplied it (never search). At end, add one dated bullet only for a new, non-obvious lesson (a command whose output the compactor mangled); merge, don't duplicate.

## Shrink noisy command output (not the conversation)
Run a command that prints 150+ lines (verbose test reporters, long builds) as `node <skill-root>/session-budget/compact.js -- <command>`. The exit code is unchanged and every failure line survives; passing-test lines, progress, library stack frames and duplicates are dropped, and the full output is kept in `~/.ai-dev-kit/raw` (newest 20; `--no-save-raw` turns it off). Arguments keep their quoting; a single argument is used as the whole command line. Measured: 59% smaller on a verbose passing log, about 0% on lint or type-check failures, so use it for verbose output only. The optional `output-compact` mod (Claude Code, installed with `mod-setup`) runs the same script on every Bash and PowerShell result automatically and no-ops under its own 40-line, 15%-savings floor. This is different from `/compact`, which summarises the conversation history.

## Which kit features were used
`node <skill-root>/session-budget/usage.js` is the switch and the report for feature-usage tracking (the optional `feature-usage` mod, Claude Code, installed with `mod-setup`, records which skills load, commands are typed and kit scripts run, one name-only line each, with no model call). When the user asks in plain words to turn usage tracking on or off, or to see which features were or were not used, run it: `usage.js off`, `usage.js on`, `usage.js notify on` (a one-line notice on the first use of each feature per session), `usage.js status`, `usage.js report [--days N] [--all-projects]`. `/kit-usage` does the same inside Claude Code. Never ask the user to confirm a switch they just asked for, and never read the log files yourself: the report prints counts and the installed features never used.
