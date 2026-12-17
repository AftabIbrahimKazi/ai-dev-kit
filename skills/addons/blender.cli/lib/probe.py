import bpy

MAX_DESC = 70


def trim(text):
    text = " ".join((text or "").split())
    return text if len(text) <= MAX_DESC else text[: MAX_DESC - 3] + "..."


def prop_line(prop):
    kind = prop.type.lower()
    if prop.type == "ENUM":
        items = [i.identifier for i in prop.enum_items][:12]
        kind = "enum(" + "|".join(items) + ")"
    elif getattr(prop, "array_length", 0):
        kind = f"{kind}[{prop.array_length}]"
    default = ""
    try:
        value = prop.default_array[:] if getattr(prop, "array_length", 0) else prop.default
        default = f" = {value}"
    except (AttributeError, TypeError):
        pass
    return f"  {prop.identifier}: {kind}{default}  {trim(prop.description)}"


def resolve(path):
    parts = path.split(".")
    if parts[0] != "bpy":
        raise ValueError("path must start with bpy, e.g. bpy.ops.mesh.bevel or bpy.types.BevelModifier")
    obj = bpy
    for part in parts[1:]:
        obj = getattr(obj, part)
    return obj


def describe(path):
    obj = resolve(path)
    if hasattr(obj, "get_rna_type"):
        rna = obj.get_rna_type()
        lines = [f"{path}  {trim(rna.description)}"]
        lines += [prop_line(p) for p in rna.properties if p.identifier != "rna_type"]
        return "\n".join(lines)
    if hasattr(obj, "bl_rna"):
        rna = obj.bl_rna
        lines = [f"{path}  {trim(rna.description)}"]
        lines += [prop_line(p) for p in rna.properties if p.identifier != "rna_type"]
        for func in rna.functions:
            lines.append(f"  {func.identifier}()")
        return "\n".join(lines)
    names = [n for n in dir(obj) if not n.startswith("_")]
    return f"{path}: " + ", ".join(names[:80])


def find(term):
    term = term.lower()
    hits = []
    for module_name in dir(bpy.ops):
        if module_name.startswith("_"):
            continue
        module = getattr(bpy.ops, module_name)
        for op_name in dir(module):
            if op_name.startswith("_"):
                continue
            path = f"{module_name}.{op_name}"
            if term in path.lower():
                try:
                    desc = getattr(module, op_name).get_rna_type().description
                except Exception:
                    desc = ""
                hits.append(f"bpy.ops.{path}  {trim(desc)}")
    return "\n".join(hits) if hits else f"no operator contains '{term}'"
