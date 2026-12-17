---
name: blender
description: Opt-in. Use to make, inspect, bake or export 3D assets (props, icons, game or web models) with Blender, instead of writing a raw bpy script each time. Load BEFORE running Blender.
---

# Blender — one warm session, short replies

**Opt-in only, never part of any default install.** Needs Blender (tested on 5.3; `BLENDER_EXE` names it when it is not in the usual place) and Python 3.

`cli/bl.py` keeps one headless Blender running between calls (about 0.3 s a call instead of 12 s), keeps the scene, and prints a few lines per reply. No MCP: nothing enters the context until a command runs. It listens on 127.0.0.1 with a random token and stops itself after 30 idle minutes. Output goes to `.blender-out/` in the working folder (`BL_OUT` changes it).

## Ask the tool, not the docs
- `python cli/bl.py help bpy.ops.mesh.bevel` gives exact arguments, types and enum values of any operator or class, add-on operators included; `find <word>` searches operator names.
- `python cli/bl.py` with no arguments lists every command.

## The short path for an asset
1. Write a JSON spec (see `cli/examples/crate.json`, `lantern.json`): materials, objects, lights, camera, `target` (`game`, `web` or `app`).
2. `build spec.json` builds it, runs the budget audit for the target and renders a preview.
3. `view` shows four angles in one image; look at it once, fix what is wrong with `exec` (any Blender Python, variables persist).
4. `finish NAME`, then for game assets `bake` (albedo with AO, ORM pack, emissive), then `export out.glb`.

| Target | Triangles | Materials | Texture | GLB |
|---|---|---|---|---|
| game | 3000 | 4 | 1024 px | 512 KB |
| web | 20000 | 6 | 2048 px | 2 MB |
| app | 50000 | 8 | 4096 px | 8 MB |

## Rules
- Run `audit --target <t>` before saying an asset is done; it prints one line per problem.
- Export game assets without `--draco` unless the project's loader has a Draco decoder.
- Use `scene --changed` after edits instead of dumping the whole scene.
- Add-ons: `addons`, `enable NAME`, `disable NAME`, `install file.zip`.
- Never run `bpy` code through the shell on its own when a warm session exists; `exec` is the same power with the scene kept.
