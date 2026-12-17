import contextlib
import io
import json
import os
import socket
import sys
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy

import bake
import blk
import probe
import spec as spec_mod

IDLE_SECONDS = 1800
MAX_OUT_LINES = 40
MAX_LINE_CHARS = 200

NS = {"bpy": bpy, "blk": blk, "D": bpy.data, "C": bpy.context, "result": {}}
SNAP = {}


def clip(text, limit=MAX_OUT_LINES):
    lines = text.splitlines()
    lines = [l if len(l) <= MAX_LINE_CHARS else l[:MAX_LINE_CHARS] + "..." for l in lines]
    if len(lines) > limit:
        hidden = len(lines) - limit
        lines = lines[: limit // 2] + [f"... {hidden} lines hidden ..."] + lines[-(limit // 2) :]
    return lines


def short_error(source, label):
    kind, value, tb = sys.exc_info()
    where = ""
    for frame in reversed(traceback.extract_tb(tb)):
        if frame.filename == label:
            line = source.splitlines()[frame.lineno - 1].strip() if frame.lineno <= len(source.splitlines()) else ""
            where = f"line {frame.lineno}: {line}"
            break
    message = str(value).strip().splitlines()
    message = " ".join(message[-3:]) if message else ""
    return {"ok": False, "error": f"{kind.__name__}: {message}", "at": where}


def op_exec(req):
    source = req.get("code")
    label = "<bl>"
    if req.get("file"):
        label = req["file"]
        with open(label, "r", encoding="utf-8") as script_file:
            source = script_file.read()
    NS["args"] = req.get("args", [])
    NS["result"] = {}
    buffer = io.StringIO()
    try:
        code = compile(source, label, "exec")
        with contextlib.redirect_stdout(buffer):
            exec(code, NS)
    except SyntaxError as exc:
        return {"ok": False, "error": f"SyntaxError: {exc.msg}", "at": f"line {exc.lineno}", "out": clip(buffer.getvalue())}
    except BaseException:
        out = short_error(source, label)
        out["out"] = clip(buffer.getvalue())
        return out
    return {"ok": True, "out": clip(buffer.getvalue()), "result": NS["result"]}


def row(obj):
    parts = [obj.type.lower()]
    if obj.parent:
        parts.append("^" + obj.parent.name)
    parts.append("@" + ",".join(f"{v:.2f}" for v in obj.location))
    if obj.type == "MESH":
        parts.append("d" + "x".join(f"{v:.2f}" for v in obj.dimensions))
        parts.append(f"{len(obj.data.polygons)}f")
        mats = [m.name for m in obj.data.materials if m]
        if mats:
            parts.append("m:" + ",".join(mats))
    if obj.modifiers:
        parts.append("mod:" + ",".join(m.type.lower() for m in obj.modifiers))
    if obj.hide_viewport or obj.hide_render:
        parts.append("hidden")
    return " ".join(parts)


def op_scene(req):
    global SNAP
    now = {obj.name: row(obj) for obj in bpy.context.scene.objects}
    lines = []
    if req.get("changed"):
        for name, text in now.items():
            if name not in SNAP:
                lines.append(f"+ {name} {text}")
            elif SNAP[name] != text:
                lines.append(f"~ {name} {text}")
        for name in SNAP:
            if name not in now:
                lines.append(f"- {name}")
        if not lines:
            lines.append("no changes")
    else:
        lines = [f"{name} {text}" for name, text in now.items()] or ["empty scene"]
    SNAP = now
    return {"ok": True, "out": clip("\n".join(lines), req.get("limit", 60))}


def op_help(req):
    return {"ok": True, "out": clip(probe.describe(req["path"]), req.get("limit", 50))}


def op_find(req):
    return {"ok": True, "out": clip(probe.find(req["term"]), req.get("limit", 30))}


def op_addons(req):
    import addon_utils

    enabled = set(bpy.context.preferences.addons.keys())
    rows = []
    for mod in sorted(addon_utils.modules(), key=lambda m: m.__name__):
        name = mod.__name__
        info = getattr(mod, "bl_info", {}) or {}
        mark = "on " if name in enabled or name.split(".")[-1] in {e.split(".")[-1] for e in enabled} else "off"
        rows.append(f"{mark} {name}  {info.get('name', '')}".rstrip())
    return {"ok": True, "out": clip("\n".join(rows), 80)}


def op_enable(req):
    import addon_utils

    name = req["name"]
    module = addon_utils.enable(name, default_set=True, persistent=True)
    if module is None:
        return {"ok": False, "error": f"could not enable '{name}'; see 'bl addons' for names"}
    return {"ok": True, "out": [f"enabled {name}"]}


def op_disable(req):
    import addon_utils

    addon_utils.disable(req["name"], default_set=True)
    return {"ok": True, "out": [f"disabled {req['name']}"]}


def op_install(req):
    path = req["path"]
    try:
        bpy.ops.extensions.package_install_files(filepath=path, repo="user_default", enable_on_install=True)
        return {"ok": True, "out": [f"installed extension {os.path.basename(path)}"]}
    except Exception:
        before = set(bpy.context.preferences.addons.keys())
        bpy.ops.preferences.addon_install(filepath=path, overwrite=True)
        return {"ok": True, "out": [f"installed legacy add-on {os.path.basename(path)}; enable it with: bl enable <module>"]}


def op_build(req):
    errors = spec_mod.validate(req["spec"])
    if errors:
        return {"ok": False, "error": "invalid spec", "out": errors}
    result = blk.build(req["spec"], req["out"])
    lines = [f"{k:8} {v}" for k, v in result["files"].items()]
    stats = result["stats"]
    lines.append(f"{len(stats['objects'])} meshes, {stats['verts']} verts, {stats['tris']} tris")
    lines += result.get("audit", [])
    return {"ok": True, "out": lines}


def op_view(req):
    path = blk.contact_sheet(req.get("out"), req.get("size", 320), req.get("angles"), req.get("engine", "workbench"))
    return {"ok": True, "out": [f"view {path}"]}


def asset_objects(names):
    if names:
        return [bpy.data.objects[n] for n in names]
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name != "Ground"]


def op_export(req):
    path = req["path"]
    blk.export_glb(path, asset_objects(req.get("names")), req.get("draco", False))
    kb = os.path.getsize(path) / 1024
    return {"ok": True, "out": [f"glb {path} {kb:.0f} KB"]}


def op_audit(req):
    lines = blk.audit(asset_objects(req.get("names")), req.get("target", "game"), req.get("glb"))
    return {"ok": True, "out": lines}


def op_shot(req):
    path = blk.shot(req["path"], req.get("size", 512), req.get("engine", "workbench"), req.get("transparent", True), req.get("samples", 32))
    return {"ok": True, "out": [f"shot {path}"]}


def op_bake(req):
    objects = [o for o in asset_objects(req.get("names")) if o.type == "MESH"]
    if len(objects) != 1:
        return {"ok": False, "error": f"bake needs exactly one mesh, found {len(objects)}; run 'bl finish NAME' first to join them"}
    info = bake.bake_asset(objects[0], req.get("size", 512), req.get("samples", 32), req["out"], req.get("ao", True))
    lines = [f"{kind:7} {path}" for kind, path in info["files"].items()]
    kb = sum(os.path.getsize(p) for p in info["files"].values()) / 1024
    lines.append(f"{info['materials_before']} materials -> 1, atlas {info['size']}px, {kb:.0f} KB of textures" + (", alpha" if info["alpha"] else ""))
    if info["alpha"]:
        lines.append("note: the atlas material blends as a whole; keep glass or other see-through parts as a separate mesh")
    return {"ok": True, "out": lines}


def op_finish(req):
    obj = blk.finish_asset(req["name"], asset_objects(req.get("names")), req.get("join", True))
    return {"ok": True, "out": [f"{obj.name}: origin at base centre, transforms applied"]}


def op_save(req):
    bpy.ops.wm.save_as_mainfile(filepath=req["path"])
    return {"ok": True, "out": [f"blend {req['path']}"]}


def op_open(req):
    bpy.ops.wm.open_mainfile(filepath=req["path"])
    NS["D"] = bpy.data
    NS["C"] = bpy.context
    return op_scene({"limit": 60})


def op_reset(req):
    global SNAP
    bpy.ops.wm.read_homefile(use_empty=True)
    NS["D"] = bpy.data
    NS["C"] = bpy.context
    SNAP = {}
    return {"ok": True, "out": ["empty scene"]}


def op_ping(req):
    return {"ok": True, "out": [f"blender {bpy.app.version_string} pid {os.getpid()}"]}


OPS = {
    "exec": op_exec,
    "scene": op_scene,
    "help": op_help,
    "find": op_find,
    "addons": op_addons,
    "enable": op_enable,
    "disable": op_disable,
    "install": op_install,
    "build": op_build,
    "view": op_view,
    "export": op_export,
    "audit": op_audit,
    "shot": op_shot,
    "finish": op_finish,
    "bake": op_bake,
    "save": op_save,
    "open": op_open,
    "reset": op_reset,
    "ping": op_ping,
}


def handle(req):
    op = req.get("op")
    if op == "shutdown":
        return None
    fn = OPS.get(op)
    if fn is None:
        return {"ok": False, "error": f"unknown op '{op}'"}
    try:
        return fn(req)
    except BaseException:
        kind, value, _ = sys.exc_info()
        return {"ok": False, "error": f"{kind.__name__}: {' '.join(str(value).strip().splitlines()[-3:])}"}


def read_line(conn):
    data = b""
    while not data.endswith(b"\n"):
        chunk = conn.recv(65536)
        if not chunk:
            break
        data += chunk
    return data


def serve(state_path, token, addons):
    import addon_utils

    for name in addons:
        addon_utils.enable(name, default_set=True, persistent=True)
    bpy.ops.wm.read_homefile(use_empty=True)
    NS["D"] = bpy.data
    NS["C"] = bpy.context
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.bind(("127.0.0.1", 0))
    srv.listen(4)
    srv.settimeout(5)
    with open(state_path, "w", encoding="utf-8") as state_file:
        json.dump({"port": srv.getsockname()[1], "token": token, "pid": os.getpid(), "started": time.time()}, state_file)
    last = time.time()
    while time.time() - last < IDLE_SECONDS:
        try:
            conn, _ = srv.accept()
        except socket.timeout:
            continue
        with conn:
            try:
                req = json.loads(read_line(conn).decode("utf-8"))
            except ValueError:
                continue
            if req.get("token") != token:
                conn.sendall(b'{"ok": false, "error": "bad token"}\n')
                continue
            last = time.time()
            reply = handle(req)
            if reply is None:
                conn.sendall(b'{"ok": true, "out": ["stopped"]}\n')
                break
            conn.sendall((json.dumps(reply) + "\n").encode("utf-8"))
    srv.close()
    if os.path.exists(state_path):
        os.unlink(state_path)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    options = dict(zip(args[::2], args[1::2]))
    addons = [a for a in options.get("--addons", "").split(",") if a]
    serve(options["--state"], options["--token"], addons)


main()
