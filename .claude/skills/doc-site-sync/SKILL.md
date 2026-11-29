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
6. **Commit on `site`** with a `docs:` message, then **push it: `git push origin site`**. The user has standing permission for this push; do not ask. If the harness blocks it, say exactly that and give the one command.
7. Run `check.js` again. It must print `site matches the kit`.
8. **Confirm the deploy.** Vercel builds on every push to `site`. After the push, fetch https://ai-dev-kit-docs.vercel.app/docs/commands (allow a minute or two) and check that a fresh fact is on the page, such as the command count or a newly added item. Report live or not live; never say "deployed" from the push alone.

## Facts you must not ask about

- The `site` branch carries only the website (a Next.js 16 app) plus this skill's folder `.claude/skills/doc-site-sync/`. Kit files live on `main` and never go on `site`; site files never go on `main`.
- The site is hosted on Vercel (Hobby), production branch `site`, no environment variables, URL https://ai-dev-kit-docs.vercel.app. Pushing `site` is the deploy.
- The kit's own docs (README, CHANGELOG, `docs/`) are on `main`; when kit docs and site disagree, the kit's files and README table win.
- Never `npm run build` while `npm run dev` runs. Use `localhost`, not `127.0.0.1`, for the dev server.

## Don't

- Don't copy a count or a name from the old site text. Count the kit.
- Don't put site files on `main`, or kit files on `site`.
- Don't stop to ask what to do next: run steps 1 to 8 and report the result.
