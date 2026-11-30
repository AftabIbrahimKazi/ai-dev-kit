---
description: "Cheat sheet: which kit command fits your situation (opens the full table, names the best match, or filters it to a job role)"
argument-hint: '[describe your situation | role <name>]  (none = open the full table)'
disable-model-invocation: true
allowed-tools: Bash(node:*)
---
!`node {{skill-root}}/skill-scope/kit.js --open --quiet $ARGUMENTS`

Arguments: $ARGUMENTS
If no arguments were given, ignore the output above and reply with the single word: done. Otherwise paste the full result above verbatim in a code block and add nothing.
