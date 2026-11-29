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
4. **Update the 3D scene.** The landing and docs scene is drawn from `src/content/kit-graph.json`, which is generated from the kit's files. After any change that adds or removes files in the kit (a command, mod, add-on, skill or doc), run `node --experimental-strip-types scripts/build-kit-graph.ts`, then `node --experimental-strip-types scripts/build-map-links.ts`. The graph step re-lays-out every node, so surviving nodes move (median about 6 units on a scene about 90 across, last measured). That is accepted; it keeps the same groups and composition. Verify by eye every time: serve the build (`npx next start -p 3111`), screenshot the landing page and the live site with headless Chrome (`--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, driven over CDP; reload once so the intro is skipped), and check that the hero, the node cloud, the `YOU` and `CLAUDE` labels and the rings are all there. Stop your own server by its port, never with a broad `taskkill`. Content-only edits (copy, numbers) do not need the graph step.
5. **Check:** `npm run build` first (it generates the types), then `npx tsc --noEmit` and `npm run lint`. All three must pass. Do not build while `npm run dev` runs.
6. **Safety scan, then commit and push.** Run `node .claude/skills/doc-site-sync/scan.js` (whole tracked tree of the site). It must print `clean`. Any `FOUND` line stops the push: remove the item, or, if it is clearly a harmless fixture, say why in one line and teach the scan about it. Only then commit on `site` with a `docs:` message and **push it: `git push origin site`**. The user has standing permission for this push; do not ask. If the harness blocks it, say exactly that and give the one command.
7. Run `check.js` again. It must print `site matches the kit`.
8. **Confirm the deploy.** Vercel builds on every push to `site`. After the push, fetch https://ai-dev-kit-docs.vercel.app/docs/commands (allow a minute or two) and check that a fresh fact is on the page, such as the command count or a newly added item. Report live or not live; never say "deployed" from the push alone. Compare against a fact that only the new build has (the served HTML of /docs/commands lists `/audit [kind]` and no `/unarchive` row). Also read `gh api repos/AftabIbrahimKazi/ai-dev-kit/commits/site/status`: it names the Vercel build and links it. A "success" status with the public page unchanged (same size, `Age` header still counting up from the old build) means the build exists only as a protected branch preview and was not promoted to production. Claude cannot fix that from the repo: tell the user to open the linked deployment in the Vercel dashboard and check its environment (Production or Preview), the project's Production Branch setting (`site`), and use Promote to Production if needed.

## Facts you must not ask about

- The `site` branch carries only the website (a Next.js 16 app) plus this skill's folder `.claude/skills/doc-site-sync/`. Kit files live on `main` and never go on `site`; site files never go on `main`.
- The site is hosted on Vercel (Hobby), production branch `site`, no environment variables, URL https://ai-dev-kit-docs.vercel.app. Pushing `site` is the deploy.
- The kit's own docs (README, CHANGELOG, `docs/`) are on `main`; when kit docs and site disagree, the kit's files and README table win.
- Never `npm run build` while `npm run dev` runs. Use `localhost`, not `127.0.0.1`, for the dev server.

## Nothing sensitive goes live

Both branches are public on GitHub, and `site` is also served by Vercel. Before ANY push of `site`, and before any push of the kit's `main` that this work leads to, the scan must be clean:

- `node .claude/skills/doc-site-sync/scan.js` scans the site tree; `node .claude/skills/doc-site-sync/scan.js --dir <kit checkout>` scans `main`; add `--staged` to scan only what is about to be pushed.
- It fails on: private keys, key-shaped strings (`sk-`, `ghp_`, `AKIA`, `AIza`, `xox`, `hf_`), secret assignments, email addresses, local user paths (`C:\Users\...`, `/home/...`), the maintainer's account names, and private files (`.env`, a root `handover.md`, `settings.local.json`, key files, `project-context/`, `memory/MEMORY.md`, `.npmrc`).
- Never put into site copy: the maintainer's name, email, machine paths, memory notes, handover text, measurements that name a private project, or any key, even a revoked one. Counts, command names and public measurements from the README are fine.
- The kit's root `handover.md` is local-only and gitignored; never stage it. Never commit `.env`, `.claude/settings.local.json` or `~/.ai-dev-kit/` data.
- If a secret was already pushed, stop and tell the user at once: it must be rotated, because deleting the commit does not unpublish it.

## Don't

- Don't copy a count or a name from the old site text. Count the kit.
- Don't put site files on `main`, or kit files on `site`.
- Don't chain `git add`, `git commit` and `git push` in one command: the kit's precommit-gate rejects that. Run them as three separate commands (a warning-only gate result is cleared by running the same command again). Use `git add -f` for this skill's folder, because a local exclude may hide `.claude/`.
- Don't stop to ask what to do next: run steps 1 to 8 and report the result.
