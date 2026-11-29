---
description: Bump package versions and changelog, or stamp ?v= versions on link and script tags (packages, link, script, all)
argument-hint: '[packages|link|script|link|script|all] [major|feature|patch|alpha|beta|rc|release | name] [scope] [--added|--changed|--fixed|--removed "text"] [--auto]'
disable-model-invocation: true
allowed-tools: Bash(node:*)
---
Version bump:

!`A={{skill-root}}/skill-scope/auto.js ; if [ -f "$A" ]; then node "$A" run version-bump bump.js $ARGUMENTS; else node {{skill-root}}/version-bump/bump.js $ARGUMENTS; fi`

With no arguments it reads the commits since the last version change (or tag) and prints a suggested bump and changelog line, so it works in a fresh session with a clean tree; `--auto` applies that suggestion as-is. First word picks the target: `packages` (the default, and the only one that needs a bump type), `link` (`<link href>`), `script` (`<script src>`), `link|script`, or `all` (packages plus both tag kinds). For link and script a following word filters by file name: `/version-bump link main.css`, `/version-bump script vendor`, `/version-bump link|script`. The `?v=` value comes from the project, never from you: its standards (`asset-version: package|hash`), else the style of its existing tags, else the package.json version. `--mode package|hash` overrides, `--dry-run` previews. Package usage: `/version-bump <major|feature|patch|alpha|beta|rc|release> [scope] [--added/--changed/--fixed/--removed "text"] [--for major|feature|patch] [--force] [--dry-run]`. With no scope it bumps every `package.json` under the current directory; a folder scopes to a group; a direct `package.json` path scopes to one package. A changelog bullet is required unless `--no-changelog` is passed. Use the `version-bump` skill if it is installed. Run with `--dry-run` first when more than one package will be touched. Show the result as reported; never run `git tag` or `git push` unless asked.
Report the result in at most 6 lines.
