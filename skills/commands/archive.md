---
description: Park skills you do not need, bring them back, or list them (archive | archive restore | archive list | archive active | archive archived)
argument-hint: '[restore|list|active|archived] [skill names...]  (none = every archivable skill)'
disable-model-invocation: true
allowed-tools: Bash(node:*)
---
Result:

!`node {{skill-root}}/skill-scope/auto.js archive $ARGUMENTS`

Arguments: $ARGUMENTS

Relay the script's lines unchanged. Variants: no verb parks (a pinned skill is reported as "pinned, not moved" and stays); `restore` brings skills back; `list` shows both sections, active and archived; `active` and `archived` show one each, one skill per line. If the script says "restored" and prints SKILL.md paths, read each path and say in one line which skills are now active. A name reported as "not installed" is passed on as is; never move anything by hand. Reply in at most 4 lines, except for `list`: relay it whole.
