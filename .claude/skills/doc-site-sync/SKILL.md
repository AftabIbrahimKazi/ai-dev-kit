---
name: doc-site-sync
description: Use when the kit changed (commands, mods, skills, add-ons, install cost) and this documentation site must catch up. Lives in the root of the site branch; run it from the site worktree.
---

# doc-site-sync

This site lives on the `site` branch of the kit repository. Its pages are TypeScript files under `src/content/`, and they go stale when the kit changes. Run this skill from the site worktree after any kit release.

## Steps

1. **Be in the worktree.** It sits at `<kit>/site/ai-dev-kit-doc-site`. If it does not exist, from the kit root run `git worktree add site/ai-dev-kit-doc-site site`. Then `git pull origin site` and `npm ci` once. `site/` must be in the kit's `.git/info/exclude`.
2. **Find the drift:** `node .claude/skills/doc-site-sync/check.js`. It compares the kit's commands, mods and add-ons with `modules.ts`, the command rows in `commands-guide.ts`, and the README's command count. Exit 1 means something differs; it names each item. Pass `--kit <path>` if the kit is not two folders up.
3. **Fix the content from the kit's own files**, never from memory or the old site text:
   - commands: `modules.ts` (commands parts) and `commands-guide.ts` (one row per command; text from the command file's description and argument hint);
   - mods: `modules.ts` and `mods-guide.ts`; add-ons: `modules.ts` and `addons-guide.ts`;
   - install cost: `INSTALL_COST_PROFILES` and its notes in `skills-guide.ts`, and `ledger.ts`, with the numbers from the kit README's "What an install costs" table;
   - a removed skill: its block in `skills-guide.ts` and any row in the matching `*-guide.ts` finder.
   Files use CRLF line endings; keep them.
4. **Regenerate the map links:** `node --experimental-strip-types scripts/build-map-links.ts`. Do not run `build-kit-graph.ts` casually; it re-lays-out every node.
5. **Check:** `npm run build` first (it generates the types), then `npx tsc --noEmit` and `npm run lint`. All three must pass. Do not build while `npm run dev` runs.
6. **Commit on `site`** with a `docs:` message. Push `site` only when the user says so; Vercel deploys that branch.
7. Run `check.js` again. It must print `site matches the kit`.

## Don't

- Don't copy a count or a name from the old site text. Count the kit.
- Don't put site files on `main`.
