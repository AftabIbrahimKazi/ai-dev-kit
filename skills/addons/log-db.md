---
name: log-db
description: Opt-in. Run a command with long output (logs, builds, test runs, process or container listings) and query the stored lines instead of reading them all. Load BEFORE running such a command or reading a large log file.
---

# Log DB — Store Long Output, Read Only What You Need

```
node <skill-root>/log-db/cli.js run "<command>"
node <skill-root>/log-db/cli.js add <log file>
node <skill-root>/log-db/cli.js errors <run>
node <skill-root>/log-db/cli.js search <run> <words>
node <skill-root>/log-db/cli.js lines <run> <from>-<to>
node <skill-root>/log-db/cli.js sql "select sev, count(*) from lines where run = 1 group by sev"
```

- A session-start line names what to run through `log-db`, including commands that printed long output before in this project. Codex, Antigravity and OpenCode also capture long output after a command; when a reply starts `[log-db`, query that run; do not rerun the command.
- `run` prints short output whole. Long output prints a digest: exit code, counts, first errors, last lines. The exit code of the command is kept.
- Answer follow-up questions from the stored run. Do not run the command again to see more.
- Query results stop at 100 rows or 4,000 characters. Narrow the query when told.
- Severity is a keyword match and can miss errors. If the digest does not explain a failure, `search` or `lines` before concluding.
- Stored per project folder under `~/.ai-dev-kit/logdb/` for 24 hours, unmasked. Delete that folder to clear it.
- Needs Node 22.13 or later. Do not use it for interactive or never-ending commands.
