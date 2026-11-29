# Installing from a terminal

A complete walkthrough for installing the kit with no AI chat open. Back to the [README](../README.md#install-into-a-project).

If you've never used a terminal before, this is every single thing to type, in order. It's the same on Windows, Mac, or Linux except step 1.

1. **Open a terminal.** Windows: click Start, type `PowerShell`, press Enter. Mac: open Terminal from Spotlight. Linux: open your usual terminal app.

2. **Check that Node.js is installed.** Type this and press Enter:

   ```shell
   node --version
   ```

   If you see something like `v22.11.0`, you're set — skip to step 3. If you see an error instead, Node.js isn't installed: go to [nodejs.org](https://nodejs.org), download the button labeled **LTS**, run the installer with its defaults, then close and reopen your terminal and try step 2 again.

3. **Download a copy of this kit.** Type these three lines one at a time, pressing Enter after each:

   ```shell
   cd Documents
   git clone https://github.com/AftabIbrahimKazi/ai-dev-kit
   cd ai-dev-kit
   ```

   (If you don't have `git`, download the ZIP from the green "Code" button on [this repo's GitHub page](https://github.com/AftabIbrahimKazi/ai-dev-kit), unzip it, and `cd` into the unzipped folder instead.)

4. **Run the installer against your actual project.** Which command to type depends on where the `ai-dev-kit` folder ended up.

   **If the `ai-dev-kit` folder is sitting inside your project folder** — for example `your-project\ai-dev-kit`, because you opened a terminal inside your project and ran `git clone` right there instead of following step 3 above — that's actually the single most common setup, and you don't need to point at a project path at all. While your terminal is still inside the `ai-dev-kit` folder, just run:

   ```shell
   node skills/meta/install-kit.cli.js install
   ```

   The installer notices it's running from inside its own folder, uses the folder one level up (your project) automatically, and prints what it assumed — so it's never a silent guess. It only stops to ask for a path if there's no safe folder to assume. If it ever guesses wrong, add `--root "C:\full\path\to\your-project"` to say so explicitly.

   **Otherwise** — the `ai-dev-kit` folder sits somewhere else, separate from your project (like `Documents`, if you followed step 3 above exactly) — you have to tell the installer which project folder to use with `--root`. There are two ways to type that command. They do the exact same thing — which one works depends only on whether you closed your terminal since step 3.

   **Option A — you never closed the terminal window from step 3.** You're still sitting inside the `ai-dev-kit` folder you just downloaded, so the installer script is right where your terminal is already looking. Type:

   ```shell
   node skills/meta/install-kit.cli.js install --root "C:\full\path\to\your-project"
   ```

   Replace `C:\full\path\to\your-project` with the folder of the project you want the kit installed into. Don't type that path by hand — open the folder in File Explorer (or Finder/your file manager) and drag it into the terminal window; the full path gets pasted in for you automatically.

   **Option B — any other time** (you closed that terminal and opened a new one, restarted your computer, or opened a terminal inside your *project* folder instead of the kit folder). The command from Option A will fail here with an error like `Cannot find module '...\skills\meta\install-kit.cli.js'` — that happens because it only looks for the installer relative to whatever folder your terminal happens to be sitting in right now, and that folder is no longer `ai-dev-kit`. Instead, give the command the full path to *both* folders, so it doesn't matter where your terminal is sitting:

   ```shell
   node "C:\full\path\to\ai-dev-kit\skills\meta\install-kit.cli.js" install --root "C:\full\path\to\your-project"
   ```

   Same trick for both paths: drag the `ai-dev-kit` folder into the terminal window to paste its path where the first one goes, then drag your project folder in for the second one.

   **Not sure which option applies to you?** Use Option B — it always works, no matter where your terminal is currently sitting.

   You don't need to know any other flags. The script asks you the rest, one question at a time, printed like this:

   ```text
   Target tool:
     1) claude
     2) opencode
     3) codex
   Type a number [1]:
   ```

   Type the number of your answer and press Enter (or just press Enter to accept whatever's shown in `[brackets]`). For a question that lets you pick several things, it says so and lets you type numbers separated by commas (`1,3,4`), or the word `all`. For a yes/no question, type `y` or `n`. Picked the wrong thing? Type `<` (or `b`) at any question to go back one step and answer it again; your earlier answers are kept. On the very first question there is nothing to go back to.

   For the skills question specifically, you won't have to pick through the whole catalog by hand: the installer scans your project first and offers **Auto-detect** (a standard skill set plus anything it recognized — a three.js or Astro dependency, an existing Shopify theme, and so on — with the matches named so it's never a silent guess) as the pre-selected option. Pressing Enter there takes it, and it asks afterward whether to add anything else on top. Choosing **Pick individually** instead — or saying yes to adding more after Auto-detect — doesn't dump the whole catalog as one list either: you pick which categories you want (workflow, standards, stack, and so on), then only skills from those categories, each line carrying a short description of what it does.

5. When it's done, it prints a summary of exactly what was installed and where. That's the whole process — there's nothing else to run afterward, and nothing extra to install first (no `npm install`, no other software).

**Already comfortable with command-line flags?** Skip the walkthrough and call every flag directly — see the full reference below. **Working inside Claude Code chat instead of a terminal?** Skip all of this too — just say *"read skills/README.md and install"* and answer the same questions as clickable buttons instead.
