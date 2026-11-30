---
description: "Project context: init (create the project-context and findings folders) or analyze (read the project, fill the indexes). No argument shows both"
argument-hint: '[init | analyze [folder] | status | add <folder> <file> | detect]'
disable-model-invocation: true
allowed-tools: Bash(node:*)
---
Project context:

!`node {{skill-root}}/project-context/layout.js $ARGUMENTS`

Act on the argument:
- No argument: the report shows the state and two options. Ask the user which one (init or analyze), recommending the one it names. Run nothing else.
- `init`: relay the report. It created only what was missing and overwrote nothing. If it says CLAUDE.md or handover.md is missing, mention it in one line and do not create them.
- `analyze`: read the survey and only the NEW and MODIFIED files it lists, by kind (text and PDF: read; images: only if the task needs them; office, design and media files: list them and ask before opening). Then write, from facts with their source file and no guesses:
  1. `project-context/index.md`, sections `## What this project is` (3 to 6 lines: what it is for, who it is for, the stack) and `## Map` (one line per top-level folder: what is there and when to open it). Keep the folders table the script maintains.
  2. each changed folder's `index.md` (at most 60 lines: Purpose, a Files table with File, What it is, Open when; Key facts with their source; Gaps and conflicts). Where two docs disagree, list both and pick neither.
  3. then run `node {{skill-root}}/project-context/layout.js stamp <folder>` for each folder you indexed, and `root` once.
  Report one line per folder. Never print the content of a private doc outside its index.
- `status`, `detect`, `add <folder> <file>`: show the result as a table; flag a missing gitignore entry or tracked files first.
Never commit `project-context/`.
Keep the reply under 15 lines.
