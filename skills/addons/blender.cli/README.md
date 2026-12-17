# bl: Blender control for Claude

One headless Blender stays running between calls, so a command takes about 0.3 s instead of 12 s, the scene persists, and replies are a few lines. It restarts itself when its own code changes. Plain CLI: no MCP, so nothing is added to the context until a command is run. It starts on first use, stops itself after 30 idle minutes, and listens on 127.0.0.1 only with a random token.

| Command | Does |
|---|---|
| `python bl.py exec "code"` or `exec -f file.py [args]` | Run any Blender Python in the live session. `bpy`, `D` (data), `C` (context), `blk` and a `result` dict are in scope; variables persist. Errors come back as one line plus the failing source line |
| `python bl.py scene [--changed]` | One line per object; `--changed` shows only what differs since the last call |
| `python bl.py help bpy.ops.mesh.bevel` | Exact arguments, types, defaults and enum values of any operator or class, add-on operators included |
| `python bl.py find bevel` | Search operator names |
| `python bl.py addons` / `enable NAME` / `disable NAME` / `install file.zip` | Control add-ons and extensions (enabled ones add their operators at once) |
| `python bl.py build spec.json` | Build from a JSON spec: .blend, .glb (no lights, camera or ground) and a preview. Resets the scene |
| `python bl.py view [--angles persp,front,side,top] [--size 320]` | One image with up to 4 views: top-left persp, top-right front, bottom-left side, bottom-right top |
| `python bl.py audit [--target game\|web\|app] [--glb file]` | Readiness check, one summary line plus one per problem: triangle and material budgets (game 3000/4, web 20000/6, app 50000/8), unapplied transforms, base off the origin plane, open edges, bad names, GLB size |
| `python bl.py finish NAME [objects]` | Apply transforms, join meshes, origin at base centre, rename |
| `python bl.py export out.glb [names] [--draco]` | GLB of the asset (ground, lights and camera left out); `--draco` shrinks it for web viewers that load a Draco decoder. The game's loaders do not, so export game assets without it |
| `python bl.py bake [name] [--size 512] [--samples 32] [--no-ao]` | Bake every material of one mesh (run `finish` first) into one UV atlas: albedo with ambient occlusion and alpha, an ORM pack (R occlusion, G roughness, B metallic) and an emissive map when used. The mesh ends with one material that exports to glTF as a single PBR material. Needs Cycles; about 7 s at 512 px |
| `python bl.py shot out.png [--size 512] [--opaque]` | One render, transparent background by default: icons, hero images, UI art |
| `python bl.py save` / `open` / `reset` | File and scene control |
| `python bl.py start [--addons a,b] [--factory]` / `stop` / `status` | Session control |

Spec fields: `name`, `target` (runs the audit after building), `finish` (join and set the origin), `segments` per object (fewer triangles), `materials`, `objects[{name,type,size,loc,rot,material,smooth,parent,modifiers}]`, `lights`, `camera`, `ground`, `world`, `render`, `export`. See [crate.json](examples/crate.json). Sizes in metres, rotations in degrees, Z up.

Tests: `python -m unittest discover -s tests`.
