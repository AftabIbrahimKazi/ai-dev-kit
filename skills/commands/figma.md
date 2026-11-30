---
description: "Convert Figma SVG exports to code. Variants: code (script only, no tokens), code|kit (script then a kit cleanup pass, default), kit"
argument-hint: '[path ...] [code | code|kit | kit] [--download-fonts] [--fonts DIR] [--force] [--dry-run]   (no path: project-context/screens/figma)'
disable-model-invocation: true
allowed-tools: Bash(node:*)
---
Figma:

!`ARGS='$ARGUMENTS'; set -f; set -- $ARGS; node {{skill-root}}/figma-code/run.js "$@"`

The report above is the whole script run. Relay it, then act on the variant it names:
- `code`: the script did everything. Reply with the report only, at most 6 lines, and make no other tool call.
- `code|kit`: after the script, do the KIT PASS block: clean the placed files to the kit's html and css standards (semantic elements, alt text, labels, tokens, responsive zones), keep the look, then run the `verify` line it prints and report PASS or the percent.
- `kit`: write the page from the intake in the report, into the places the project keeps such files, then run the `verify` line and report PASS or the percent.
For anything about the tool itself (flags, rules, first-run steps), read `{{skill-root}}/figma-code/GUIDE.md` first; the script report above needs no other file.
Never paste or attach the SVG (an export can be 15 MB; pass its path). A missing font explains a failing diff: say so first and suggest `--download-fonts` (the only network use) or `--fonts <folder>`. Never loosen the diff limit to pass. PNG files are not converted; open one only for a layout question. To run `code` with no model at all, type `node <skill-root>/figma-code/run.js <path> code` in a terminal.
