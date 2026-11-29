# The documentation website

Back to the [README](../README.md).

The kit has a docs site at [https://ai-dev-kit-docs.vercel.app](https://ai-dev-kit-docs.vercel.app) (Next.js, deployed on Vercel). Its source lives on a separate git branch called `site`, not on `main`. That keeps the site's files out of the folder you get when you clone the kit.

**What you get when you clone.** `git clone` checks out `main` only, so there is no `site/` folder in your working copy. Git still downloads the `site` branch's history in the background. To skip that too, clone with `git clone --single-branch`.

**To work on the site**, from the root of your kit checkout:

```bash
git worktree add site/ai-dev-kit-doc-site site
cd site/ai-dev-kit-doc-site
npm install
npm run dev
```

`site/` is ignored by `main`, so the worktree never shows up in `git status` here. Keeping the site at that exact path matters: the scripts that rebuild the site's kit map (`scripts/build-kit-graph.ts`, `scripts/build-map-links.ts`) read the kit's files three folders up.

**To change the kit's content and refresh the site**, commit the kit change on `main`, then re-run those two scripts inside the site worktree and commit the result on the `site` branch. The site's own README, on that branch, has the full steps and the Vercel setup.

**Featured on Three.js Resources.** The docs site is listed on [Three.js Resources](https://threejsresources.com/showcase/ai-dev-kit-docs-site). The site's footer carries their badge as a backlink; it exists only on the `site` branch, so nothing about it ships in a clone of the kit.
