PRIMITIVES = ("cube", "sphere", "cylinder", "cone", "plane", "torus")
MODIFIERS = ("bevel", "subsurf", "array", "solidify", "mirror", "triangulate")
LIGHTS = ("sun", "point", "spot", "area")
ENGINES = ("workbench", "cycles")


def is_vec(value, n):
    return isinstance(value, (list, tuple)) and len(value) == n and all(isinstance(v, (int, float)) for v in value)


def check_vec(errors, where, value, n):
    if value is not None and not is_vec(value, n):
        errors.append(f"{where}: expected {n} numbers")


def validate(spec):
    errors = []
    if not isinstance(spec, dict):
        return ["spec must be a JSON object"]
    if not isinstance(spec.get("name"), str) or not spec["name"].strip():
        errors.append("name: required string")
    materials = spec.get("materials", {})
    if not isinstance(materials, dict):
        errors.append("materials: expected an object")
        materials = {}
    for key, mat in materials.items():
        if not isinstance(mat, dict):
            errors.append(f"materials.{key}: expected an object")
            continue
        check_vec(errors, f"materials.{key}.color", mat.get("color"), 3)
        check_vec(errors, f"materials.{key}.emission", mat.get("emission"), 3)
    objects = spec.get("objects", [])
    if not isinstance(objects, list):
        errors.append("objects: expected a list")
        objects = []
    names = set()
    for i, obj in enumerate(objects):
        where = f"objects[{i}]"
        if not isinstance(obj, dict):
            errors.append(f"{where}: expected an object")
            continue
        name = obj.get("name")
        if not isinstance(name, str) or not name:
            errors.append(f"{where}.name: required string")
        elif name in names:
            errors.append(f"{where}.name: duplicate '{name}'")
        else:
            names.add(name)
        if obj.get("type") not in PRIMITIVES:
            errors.append(f"{where}.type: one of {', '.join(PRIMITIVES)}")
        check_vec(errors, f"{where}.size", obj.get("size"), 3)
        if obj.get("segments") is not None and not (isinstance(obj["segments"], int) and 3 <= obj["segments"] <= 128):
            errors.append(f"{where}.segments: integer 3 to 128")
        check_vec(errors, f"{where}.loc", obj.get("loc"), 3)
        check_vec(errors, f"{where}.rot", obj.get("rot"), 3)
        if obj.get("material") is not None and obj["material"] not in materials:
            errors.append(f"{where}.material: '{obj['material']}' is not defined in materials")
        for j, mod in enumerate(obj.get("modifiers", [])):
            if not isinstance(mod, dict) or mod.get("type") not in MODIFIERS:
                errors.append(f"{where}.modifiers[{j}].type: one of {', '.join(MODIFIERS)}")
    for i, obj in enumerate(objects):
        parent = obj.get("parent") if isinstance(obj, dict) else None
        if parent is not None and parent not in names:
            errors.append(f"objects[{i}].parent: '{parent}' is not an object name")
    for i, light in enumerate(spec.get("lights", [])):
        if not isinstance(light, dict) or light.get("type") not in LIGHTS:
            errors.append(f"lights[{i}].type: one of {', '.join(LIGHTS)}")
    camera = spec.get("camera")
    if camera is not None:
        if not isinstance(camera, dict):
            errors.append("camera: expected an object")
        else:
            check_vec(errors, "camera.loc", camera.get("loc"), 3)
            check_vec(errors, "camera.target", camera.get("target"), 3)
    if spec.get("target") is not None and spec["target"] not in ("game", "web", "app"):
        errors.append("target: one of game, web, app")
    render = spec.get("render", {})
    if render.get("engine", "workbench") not in ENGINES:
        errors.append(f"render.engine: one of {', '.join(ENGINES)}")
    return errors
