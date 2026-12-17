import argparse
import glob
import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LIB = ROOT / "lib"
DAEMON = LIB / "daemon.py"
DEFAULT_OUT = Path(os.environ.get("BL_OUT") or Path.cwd() / ".blender-out")
STATE = DEFAULT_OUT / ".daemon.json"
LOG = DEFAULT_OUT / "daemon.log"
START_WAIT_S = 40
CALL_TIMEOUT_S = 900
DETACHED = 0x00000008 | 0x00000200 if os.name == "nt" else 0

sys.path.insert(0, str(LIB))
import spec as spec_mod


def kit_env(name):
    try:
        for line in (Path.home() / ".ai-dev-kit" / ".env").read_text(encoding="utf-8").splitlines():
            if line.startswith(name + "="):
                return line.split("=", 1)[1].strip().strip('"')
    except OSError:
        pass
    return None


def find_blender():
    candidates = [os.environ.get("BLENDER_EXE"), kit_env("BLENDER_EXE")]
    for pattern in (r"C:\Program Files\Blender Foundation\Blender *\blender.exe", "/Applications/Blender.app/Contents/MacOS/Blender", "/usr/bin/blender", "/snap/bin/blender"):
        candidates += sorted(glob.glob(pattern), reverse=True)
    candidates.append(shutil.which("blender"))
    for path in candidates:
        if path and os.path.exists(path):
            return path
    return None


def read_state():
    try:
        return json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def call(state, request):
    request = {**request, "token": state["token"]}
    with socket.create_connection(("127.0.0.1", state["port"]), timeout=5) as conn:
        conn.settimeout(CALL_TIMEOUT_S)
        conn.sendall((json.dumps(request) + "\n").encode("utf-8"))
        data = b""
        while not data.endswith(b"\n"):
            chunk = conn.recv(65536)
            if not chunk:
                break
            data += chunk
    return json.loads(data.decode("utf-8"))


def alive(state):
    if not state:
        return False
    try:
        return call(state, {"op": "ping"}).get("ok", False)
    except (OSError, ValueError):
        return False


def stale(state):
    newest = max(path.stat().st_mtime for path in LIB.glob("*.py"))
    return newest > state.get("started", 0)


def start(addons="", factory=False):
    state = read_state()
    if alive(state) and not stale(state):
        return state
    if alive(state):
        call(state, {"op": "shutdown"})
        time.sleep(1.0)
    exe = find_blender()
    if not exe:
        sys.exit("Blender not found. Set BLENDER_EXE to the Blender executable.")
    DEFAULT_OUT.mkdir(parents=True, exist_ok=True)
    if STATE.exists():
        STATE.unlink()
    token = secrets.token_hex(16)
    cmd = [exe, "--background"]
    if factory:
        cmd.append("--factory-startup")
    cmd += ["--python", str(DAEMON), "--", "--state", str(STATE), "--token", token, "--addons", addons]
    with open(LOG, "w", encoding="utf-8") as log:
        subprocess.Popen(cmd, stdout=log, stderr=log, stdin=subprocess.DEVNULL, creationflags=DETACHED, close_fds=True, start_new_session=os.name != "nt")
    deadline = time.time() + START_WAIT_S
    while time.time() < deadline:
        state = read_state()
        if state and alive(state):
            return state
        time.sleep(0.25)
    tail = LOG.read_text(encoding="utf-8", errors="replace").strip().splitlines()[-8:]
    sys.exit("Blender did not start:\n  " + "\n  ".join(tail))


def send(request):
    state = start()
    reply = call(state, request)
    for line in reply.get("out", []):
        print(line)
    if reply.get("result"):
        print(json.dumps(reply["result"]))
    if not reply.get("ok"):
        print("error: " + reply.get("error", "failed"), file=sys.stderr)
        if reply.get("at"):
            print("  " + reply["at"], file=sys.stderr)
        return 1
    return 0


def cmd_start(args):
    state = start(args.addons or "", args.factory)
    print(call(state, {"op": "ping"})["out"][0])
    return 0


def cmd_stop(args):
    state = read_state()
    if not alive(state):
        print("not running")
        return 0
    call(state, {"op": "shutdown"})
    print("stopped")
    return 0


def cmd_status(args):
    state = read_state()
    print(call(state, {"op": "ping"})["out"][0] if alive(state) else "not running")
    return 0


def cmd_exec(args):
    if args.file:
        return send({"op": "exec", "file": str(Path(args.file).resolve()), "args": args.args})
    return send({"op": "exec", "code": args.code})


def cmd_build(args):
    spec = json.loads(Path(args.spec).read_text(encoding="utf-8"))
    errors = spec_mod.validate(spec)
    if errors:
        for message in errors:
            print("  " + message, file=sys.stderr)
        return 1
    if args.engine:
        spec.setdefault("render", {})["engine"] = args.engine
    out = Path(args.out).resolve() / spec["name"]
    return send({"op": "build", "spec": spec, "out": str(out)})


def cmd_check(args):
    errors = spec_mod.validate(json.loads(Path(args.spec).read_text(encoding="utf-8")))
    for message in errors:
        print("  " + message, file=sys.stderr)
    print("spec ok" if not errors else f"{len(errors)} problem(s)")
    return 1 if errors else 0


def cmd_view(args):
    out = str(Path(args.out).resolve()) if args.out else str((DEFAULT_OUT / "view.png").resolve())
    angles = args.angles.split(",") if args.angles else None
    return send({"op": "view", "out": out, "size": args.size, "angles": angles, "engine": args.engine})


def cmd_export(args):
    return send({"op": "export", "path": str(Path(args.path).resolve()), "names": args.names, "draco": args.draco})


def cmd_shot(args):
    return send({"op": "shot", "path": str(Path(args.path).resolve()), "size": args.size, "engine": args.engine, "transparent": not args.opaque, "samples": args.samples})


def cmd_path_op(op):
    return lambda args: send({"op": op, "path": str(Path(args.path).resolve())})


def main():
    parser = argparse.ArgumentParser(prog="bl", description="Blender control for Claude: one warm headless Blender, compact output")
    sub = parser.add_subparsers(dest="command", required=True)

    s = sub.add_parser("start", help="start the warm Blender (other commands start it on demand)")
    s.add_argument("--addons", help="comma-separated add-on modules to enable")
    s.add_argument("--factory", action="store_true", help="ignore the user's preferences")
    s.set_defaults(fn=cmd_start)
    sub.add_parser("stop", help="stop the warm Blender").set_defaults(fn=cmd_stop)
    sub.add_parser("status", help="is it running").set_defaults(fn=cmd_status)

    s = sub.add_parser("exec", help="run Python in the live Blender session (state persists between calls)")
    s.add_argument("code", nargs="?", default="")
    s.add_argument("-f", "--file")
    s.add_argument("args", nargs="*")
    s.set_defaults(fn=cmd_exec)

    s = sub.add_parser("scene", help="compact list of objects; --changed shows only what differs since the last call")
    s.add_argument("--changed", action="store_true")
    s.set_defaults(fn=lambda a: send({"op": "scene", "changed": a.changed}))

    s = sub.add_parser("help", help="exact arguments of a Blender API path, e.g. bpy.ops.mesh.bevel")
    s.add_argument("path")
    s.set_defaults(fn=lambda a: send({"op": "help", "path": a.path}))
    s = sub.add_parser("find", help="search operator names, e.g. bevel")
    s.add_argument("term")
    s.set_defaults(fn=lambda a: send({"op": "find", "term": a.term}))

    sub.add_parser("addons", help="list add-ons and extensions, on or off").set_defaults(fn=lambda a: send({"op": "addons"}))
    s = sub.add_parser("enable", help="enable an add-on by module name")
    s.add_argument("name")
    s.set_defaults(fn=lambda a: send({"op": "enable", "name": a.name}))
    s = sub.add_parser("disable", help="disable an add-on")
    s.add_argument("name")
    s.set_defaults(fn=lambda a: send({"op": "disable", "name": a.name}))
    s = sub.add_parser("install", help="install an add-on or extension from a .zip")
    s.add_argument("path")
    s.set_defaults(fn=cmd_path_op("install"))

    s = sub.add_parser("build", help="build .blend, .glb and a preview from a JSON spec (resets the scene)")
    s.add_argument("spec")
    s.add_argument("--out", default=str(DEFAULT_OUT))
    s.add_argument("--engine", choices=spec_mod.ENGINES)
    s.set_defaults(fn=cmd_build)
    s = sub.add_parser("check", help="validate a spec without Blender")
    s.add_argument("spec")
    s.set_defaults(fn=cmd_check)

    s = sub.add_parser("view", help="one image with up to 4 angles (persp,front,side,top) of the current scene")
    s.add_argument("--angles")
    s.add_argument("--size", type=int, default=320)
    s.add_argument("--out")
    s.add_argument("--engine", choices=spec_mod.ENGINES, default="workbench")
    s.set_defaults(fn=cmd_view)

    s = sub.add_parser("export", help="export the scene (or named objects) as GLB")
    s.add_argument("path")
    s.add_argument("names", nargs="*")
    s.add_argument("--draco", action="store_true", help="Draco-compress meshes for web viewers that set a Draco decoder; the game loaders read only plain or meshopt GLB")
    s.set_defaults(fn=cmd_export)
    s = sub.add_parser("audit", help="game/web/app readiness: triangles, materials, transforms, pivot, open edges, GLB size")
    s.add_argument("--target", choices=["game", "web", "app"], default="game")
    s.add_argument("--glb", help="also check this exported file's size")
    s.add_argument("names", nargs="*")
    s.set_defaults(fn=lambda a: send({"op": "audit", "target": a.target, "glb": a.glb, "names": a.names}))
    s = sub.add_parser("finish", help="apply transforms, join meshes, put the origin at the base centre, name the asset")
    s.add_argument("name")
    s.add_argument("names", nargs="*")
    s.set_defaults(fn=lambda a: send({"op": "finish", "name": a.name, "names": a.names}))
    s = sub.add_parser("bake", help="bake all materials of one mesh into one atlas: albedo (with ambient occlusion), roughness/metallic pack, emissive if used")
    s.add_argument("names", nargs="*")
    s.add_argument("--size", type=int, default=512)
    s.add_argument("--samples", type=int, default=32)
    s.add_argument("--no-ao", action="store_true")
    s.add_argument("--out", default=str(DEFAULT_OUT))
    s.set_defaults(fn=lambda a: send({"op": "bake", "names": a.names, "size": a.size, "samples": a.samples, "ao": not a.no_ao, "out": str(Path(a.out).resolve())}))
    s = sub.add_parser("shot", help="one render at full size, transparent background by default (icons, hero images)")
    s.add_argument("path")
    s.add_argument("--size", type=int, default=512)
    s.add_argument("--engine", choices=spec_mod.ENGINES, default="workbench")
    s.add_argument("--samples", type=int, default=32)
    s.add_argument("--opaque", action="store_true")
    s.set_defaults(fn=cmd_shot)
    s = sub.add_parser("save", help="save the session as .blend")
    s.add_argument("path")
    s.set_defaults(fn=cmd_path_op("save"))
    s = sub.add_parser("open", help="open a .blend into the session")
    s.add_argument("path")
    s.set_defaults(fn=cmd_path_op("open"))
    sub.add_parser("reset", help="empty the scene").set_defaults(fn=lambda a: send({"op": "reset"}))
    sub.add_parser("doctor", help="find Blender").set_defaults(fn=lambda a: print(find_blender() or "Blender not found"))

    args = parser.parse_args()
    sys.exit(args.fn(args) or 0)


if __name__ == "__main__":
    main()
