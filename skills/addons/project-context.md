---
name: project-context
description: Opt-in. Use to set up project docs (requirements, brand, design), or when a project-context/ folder exists. Load BEFORE reading it.
---

# Project Context — Private Project Docs, Indexed for Few Tokens

**This is opt-in only, never part of any default install.** Some projects, mostly office work, come with requirements, brand and taste notes, assets, feature lists and Figma links. This add-on keeps them in one gitignored folder, `project-context/`, and gives each sub-folder an `index.md` so the agent finds a fact without reading the raw files.

## Learnings
Apply `learnings.md` if the `learnings-inject` mod supplied it (never search). At end, add one dated bullet only for a new, non-obvious lesson (an index layout that saved reads, or a file type that was misread); merge, don't duplicate.

## The layout
`/ctx init` creates this tree where parts are missing, and never overwrites a file:
```
project-context/        private, gitignored
  index.md              what the project is, a map, and the folders table
  bug-sheet/            raw bug lists and sheets from the client or testers
  docs/                 index.md, idea-docs/ (raw ideas), plan-docs/ (plans to build from)
  screens/              assets/{3d,audio,icons,images,videos}/, figma/ (SVG and PNG exports)
findings/               bug reports found while working
  index.md, kit/ (the kit misbehaved), project/ (this project's code misbehaved)
  each folder: index.md and a report template named <kind>-bug-report-<title>-<time>-<week-day>-<dd-mm-yyyy>.md
```
`CLAUDE.md` and `handover.md` stay with the installer and the handover skill; `init` only reports if they are missing. A folder you add yourself works too: `layout.js` passes `add`, `status`, `changed`, `stamp` and `root` to the scanner, which tracks any folder under `project-context/`.

## The tool
`/ctx` (no argument) shows the state and two options: **init** (create the layout) and **analyze** (read the project and fill the indexes). The script is `node <skill-root>/project-context/layout.js <command>` (plain Node); the other commands go to `scan.js` through it.

| Command | Does |
|---|---|
| (none) | Shows whether the layout exists and the two options. |
| `init` | Creates the missing folders and index templates, adds `project-context/` to `.gitignore`. |
| `analyze [folder]` | Prints a survey of the project (name, type, stack, readme line, top-level folders, recent commits) and the new, modified and deleted files; the model then fills `project-context/index.md` and each changed folder's `index.md`. |
| `status` | Folders, file counts, current or stale, gitignore state, and a leak check for tracked files. |
| `changed [folder]` | New, modified and deleted files since the last analysis. |
| `stamp <folder>` | Records the folder as analyzed. Run it after writing its `index.md`. |
| `root` | Rebuilds the folder table in `project-context/index.md`. |
| `add <folder> <file>...` | Copies files into a folder. |
| `detect` | Guesses the project type and lists existing doc candidates. |
Index files are `index.md`; an older `index.md` is still read.

## Setup (user asks for the feature)
1. Run `/ctx`. If it recommends `init`, run it. The tree is fixed, so there are no folder questions.
2. Tell the user to drop files into the folders (client docs in `docs/`, exports in `screens/figma/`, assets in `screens/assets/`), then run `/ctx analyze`.
3. Ask to add one line to the session-protocol file (`CLAUDE.md` or `AGENTS.md`): "If `project-context/index.md` exists, read it before work that depends on requirements, brand, design or assets." A skill description may not fire on its own; this line makes every session check.

## Analyze (user asks, or after files change)
1. Run `changed [folder]`. Read only `NEW` and `MODIFIED` files, by kind:
   - Text and PDF: read. Text over 200 KB: headings and the first 2 KB.
   - Images: view only those the task needs; otherwise list by name.
   - Office, design and media files: list them, and ask before opening.
   - Figma: no connector needed. The user exports frames from Figma as SVG with "Outline text" unchecked (colors, fonts, text; outlined text is not readable) and PNG (reference) into a folder; `node <skill-root>/project-context/figma.js <folder> [--link <url>] [--write]` measures them and drafts `design/figma.md` in code, so no tokens go on reading exports. Open a PNG only for a layout question.
   - To turn an exported SVG into pixel-matched HTML and CSS, use the separate opt-in `figma-code` add-on: keep the SVG in `project-context/design/` (custom font files in `project-context/design/fonts/`), run `/figma code build --download-fonts`, and it records one row per frame in `design/figma-code.md` for `/ctx analyze` and `/pickup`. The generated code goes to `figma-code-out/` (or the framework folders), never into this private folder. Never attach a large SVG to a chat message: give its path.
2. Update the folder's `index.md`: add or change rows for those files, remove rows for `DELETED` ones, keep the rest. Layout, at most 60 lines:
   `# <folder>`, `Purpose: <one line>`, `Updated: <date>`, a **Files** table (File, What it is, Open when), a **Key facts** table (Fact, Source file), and **Gaps and conflicts**.
3. Facts come from the files, each with its source. Do not infer. Where two docs disagree, list both under conflicts and do not pick one.
4. Run `stamp <folder>`, then report one line per folder.

## Using it in a session
1. At session start, if `project-context/` exists, read only `project-context/index.md`.
2. For a task, open the relevant folder's `index.md` and answer from its Key facts. Open a raw file only when the index says to, or when exact wording, numbers or tokens are needed.
3. Never read all folders. Run `status` when the index may be old; if a folder is stale, say so and offer `/ctx analyze` before relying on it.
4. The agent edits `index.md` files only. Never edit the user's docs. When a decision is settled during development, propose one line for the user's decisions folder and wait for approval.

## Privacy rules
1. The folder is gitignored and `pre-commit` blocks any staged file under it.
2. Never put its content in a commit, PR, issue, published page, document connector, web search or subagent prompt unless the user says so for that content.
3. If a file holds credentials, say "credentials present in <file>". Never print them.
4. These docs may not follow the kit's standards. Do not rewrite them or flag their style. If a doc conflicts with a coding standard, the standard governs the code; flag the conflict.

## Failure mode this prevents
Re-reading a pile of raw documents every session, answering from a stale summary, picking one side of two contradicting docs, or private client material ending up in a commit or a published page.
