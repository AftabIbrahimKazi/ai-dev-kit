# Maintaining the kit

Keeping this repository and its installs in sync, the project signature, and company standards. Back to the [README](../README.md).

- **This repo is the canonical home.** Improve skills here, then re-run the install into projects; the installer diffs before overwriting so locally-evolved copies are never silently clobbered.
- New skills follow the quality bar in [skills/meta/skill-writer.md](../skills/meta/skill-writer.md).
- Standards edits follow the repo's own principles ([index.md → Principles](../coding-standards/index.md)): testable, declarative, wrong/right examples mandatory. Machine-checkable rule changes update [`coding-standards/tooling/`](../coding-standards/tooling/) in the same commit.
- `learnings.md` files are gitignored — they belong to the project that earned them. Lessons worth keeping forever get promoted into skill bodies (see `memory-gardener`).

### Project signature: your own watermark

A signature is a short alias you choose when you install, or choose not to have. It watermarks the code written to your standards, so anyone can see it follows them and a script can check it. The kit never picks one for you.

**Walkthrough.** Pick 2 to 6 letters, for example `acme`. Install with it, or answer the prompt when the installer asks:

```shell
node skills/meta/install-kit.cli.js install --library . --root "C:\work\my-app" --tool claude --skills handover --standards --signature acme
```

Press Enter at the prompt (or pass `--signature none`) for no alias; nothing is then written or checked. Change it later with `signature set <alias>`, drop it with `signature remove`, see it with `signature show`. Add `--dry-run` to see what would change.

What one alias does, in exactly three places: `acme-name` for classes and ids, `data-acme-name` for data attributes (`css-standards.md` RULE 11), `AcmeName` for shared UI components. It fills the project table's "Selector signature" row (the original row comes back when you remove it), and joins the Company Standards block and `INDEX.md` if you use company standards.

**It covers your own code only.** The rule text tells the AI never to rename, prefix or restyle a class, attribute or component that comes from a package, framework or library (`btn`, `col-6`, `swiper-slide`, `data-bs-toggle`). The check (`code-audit` rule `css-11`, review level) skips `node_modules`, `vendor`, third-party, minified and generated files, the names that your `package.json` dependencies bring (Bootstrap, Bulma, Swiper, Font Awesome and others), and anything you list in `.claude/code-audit.json` under `signatureIgnore` (file globs) or `signatureExempt` (name prefixes).

| Command or flag | What it does |
|---|---|
| `install --signature <alias or none>` | Sets the alias (or none) during install. The interactive installer asks. |
| `signature set <alias>` | Sets or changes it on an installed project. |
| `signature remove` | Removes it and restores the table row exactly. |
| `signature show` | Prints the current alias or null. |
| `--dry-run` | With `signature set` or `remove`: report, write nothing. |

**Choosing how hard it is enforced.** By default the checks are advice (review level). A project, or a company that wants hard enforcement, can tighten them in `.claude/code-audit.json`:

| Setting | Effect |
|---|---|
| `"signatureMode": "strict"` | The signature rules become hard rules: `edit-check` tells the AI to fix them, and the pre-commit check blocks a commit that adds one. Only lines you changed count, so old code never blocks. |
| `"bannedImports": ["jquery", {"pattern": "@mui/*", "message": "use the shared component"}]` | An import of a banned library (a name, a sub-path or a glob) is a hard rule. A company that forbids libraries lists them here, which keeps framework names out of the rules altogether. Off unless you list some. |
| learned exemptions | You rarely write `signatureExempt` by hand. The check already exempts the names your `package.json` dependencies bring, from a built-in table and from the CSS each installed package ships (`node_modules/<dep>/**/*.css`, capped, cached in `.claude/code-audit.pkg.json` until `package.json` changes). The gap is a library loaded from a CDN: run `node skills/standards/code-audit.audit.js --suggest-exempt` and it groups what was flagged by first word and prints the `signatureExempt` line to paste. |
| `"signatureComponentDirs": ["components", "widgets"]` | Where shared components live. Default: `components`, `ui`, `shared`. Pages, views, screens, tests and stories are never treated as shared components. |

Component names are checked too (rule `css-11-component`): an exported component, a `.vue` or `.svelte` file, or a Dart widget in those folders should start with the capitalised alias (`AcmeButton`). It sees `export function`, `export class`, `export const X = () =>`, `memo` and `forwardRef`, export lists (`export { X }`, `export { X as Y }` checks the public name `Y`), `export default X`, and wrapped exports such as `export default connect(a)(X)`. Under the kit's naming rule functions are camelCase, so a Pascal-case function in those folders is a component. It reads patterns, not a full syntax tree, so an exotic export (`export * from`, a component built by a factory) can still be missed. A deliberate exception is a `DEVIATION: css-11 <reason>` comment, as with any rule.

`uninstall --all` restores the row too. If your company's docs already use a prefix, `company sync` prints it as a hint; the choice stays yours.

### Company standards: your own rules, kept separate from the kit's

If your company already has its own standards (a design system, a style guide, a standards repo of markdown docs), the kit gives them a place of their own instead of mixing them into the kit's files: `company/` inside the standards (`.claude/skills/coding-standards/company/`). You drop the docs in; the kit never edits them.

**Walkthrough.** From the `ai-dev-kit` folder, with your project at `C:\work\my-app` and your company docs in `C:\docs\company-rules`:

```shell
node skills/meta/install-kit.cli.js company sync --library . --root "C:\work\my-app" --company-from "C:\docs\company-rules"
```

The first time, it asks one question: what should happen to the kit's own default standards?

1. **Install the default standards too.** Company rules win where they disagree; the defaults still apply where the company docs are silent. Nothing is removed.
2. **Don't install the default standards.** Your company rules are the only standards. No default files are installed.
3. **Auto-detect.** The kit reads your files' names, titles and headings and removes only the defaults your company clearly replaces (for example the kit's design standard, when you bring a full design system). Everything else stays. It prints what it decided and why.

Then it builds four things, all small: `company/INDEX.md` in that folder (a routing table, so the AI reads only the file a task needs and not the whole folder), a `company-standards` skill, a marked block in `CLAUDE.md`/`AGENTS.md`, and a record in `.ai-dev-kit.json`. If your docs already contain a "when you build X, read Y" table, it is imported as the routes. The `standards-chain` mod then makes the AI read `INDEX.md` before it edits UI or code files.

Add or change docs later? Run `company sync` again. Check where things stand with `company status`. To take it all out: `company remove` deletes the generated files and puts back any default it had removed, and leaves your docs alone. Add `--purge` to delete your docs too.

**Read this before choosing auto-detect.** It is a guess from file names, titles and headings; it does not read your rule text. It removes a default only when your company has a file named for that subject plus at least one more related file. It never removes the accessibility, QA, git or versioning defaults. Partial overlap keeps the default (a design system that mentions CSS tokens does not replace the kit's CSS standard). A wrong guess is reversible: `company sync --company-defaults keep` puts everything back.

| Flag | What it does |
|---|---|
| `company sync` | Scans the `company/` folder, rebuilds `INDEX.md`, the skill and the `CLAUDE.md` block, and applies the defaults choice. Safe to repeat. |
| `company status` | Shows the mode, how many files are indexed, and whether the folder changed since (`stale`). |
| `company remove` | Removes everything the kit generated and restores removed defaults (give it `--library`). Your docs stay. |
| `--company-from <folder>` | Copies that folder into `company/` (skips `.git` and `node_modules`). Also accepted by `install`. |
| `--company-defaults keep\|drop\|auto` | The three choices above. Also accepted by `install` (`install --company` alone asks). |
| `--dry-run` | With `company sync` or `company remove`: print what would change and write nothing. Refused by every other command. |
| `--force` | With `--company-from`: overwrite company files that already exist and differ. Without it they are left alone and listed. |
| `--purge` | With `company remove`: also deletes your docs in `company/`. |

`update` regenerates `INDEX.md` and never re-installs a default that was removed. `uninstall --all` removes the generated parts; `--remove-standards` deletes the kit's defaults but never `company/`; `--purge-company` removes your docs too.
