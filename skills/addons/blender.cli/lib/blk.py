import math
import os

import bpy
from mathutils import Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def make_material(name, spec):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get("Principled BSDF")
    color = spec.get("color", [0.8, 0.8, 0.8])
    rgba = (*color, spec.get("alpha", 1.0))
    mat.diffuse_color = rgba
    if node is not None:
        node.inputs["Base Color"].default_value = rgba
        node.inputs["Roughness"].default_value = spec.get("roughness", 0.5)
        node.inputs["Metallic"].default_value = spec.get("metallic", 0.0)
        if "emission" in spec:
            node.inputs["Emission Color"].default_value = (*spec["emission"], 1.0)
            node.inputs["Emission Strength"].default_value = spec.get("emission_strength", 1.0)
        if spec.get("alpha", 1.0) < 1.0:
            node.inputs["Alpha"].default_value = spec["alpha"]
    return mat


def select_only(obj):
    for other in bpy.context.view_layer.objects:
        other.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def add_primitive(kind, segments=32):
    if kind == "cube":
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=segments, ring_count=max(3, segments // 2))
    elif kind == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, vertices=segments)
    elif kind == "cone":
        bpy.ops.mesh.primitive_cone_add(radius1=0.5, depth=1, vertices=segments)
    elif kind == "plane":
        bpy.ops.mesh.primitive_plane_add(size=1)
    elif kind == "torus":
        bpy.ops.mesh.primitive_torus_add(major_radius=0.4, minor_radius=0.1, major_segments=segments, minor_segments=max(4, segments // 3))
    return bpy.context.active_object


def add_modifier(obj, spec):
    kind = spec["type"]
    if kind == "bevel":
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = spec.get("width", 0.02)
        mod.segments = spec.get("segments", 2)
    elif kind == "subsurf":
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = spec.get("levels", 2)
        mod.render_levels = spec.get("levels", 2)
    elif kind == "array":
        mod = obj.modifiers.new("Array", "ARRAY")
        mod.count = spec.get("count", 2)
        mod.use_relative_offset = False
        mod.use_constant_offset = True
        mod.constant_offset_displace = spec.get("offset", [1, 0, 0])
    elif kind == "solidify":
        mod = obj.modifiers.new("Solidify", "SOLIDIFY")
        mod.thickness = spec.get("thickness", 0.05)
    elif kind == "mirror":
        mod = obj.modifiers.new("Mirror", "MIRROR")
        axes = spec.get("axes", [True, False, False])
        mod.use_axis = axes
    elif kind == "triangulate":
        obj.modifiers.new("Triangulate", "TRIANGULATE")


def apply_modifiers(obj):
    select_only(obj)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def add_object(spec, materials):
    obj = add_primitive(spec["type"], spec.get("segments", 32))
    obj.name = spec["name"]
    if spec.get("size"):
        obj.dimensions = spec["size"]
    obj.location = spec.get("loc", [0, 0, 0])
    obj.rotation_euler = [math.radians(a) for a in spec.get("rot", [0, 0, 0])]
    select_only(obj)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if spec.get("smooth"):
        bpy.ops.object.shade_smooth()
    material = materials.get(spec.get("material"))
    if material is not None:
        obj.data.materials.append(material)
    for mod in spec.get("modifiers", []):
        add_modifier(obj, mod)
    return obj


def add_light(spec, index):
    kind = spec["type"].upper()
    data = bpy.data.lights.new(f"Light{index}", kind)
    data.energy = spec.get("energy", 3.0 if kind == "SUN" else 800.0)
    data.color = spec.get("color", [1, 1, 1])
    obj = bpy.data.objects.new(f"Light{index}", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = spec.get("loc", [4, -4, 6])
    obj.rotation_euler = [math.radians(a) for a in spec.get("rot", [50, 0, 30])]
    return obj


def add_camera(spec):
    data = bpy.data.cameras.new("Camera")
    data.lens = spec.get("lens", 50)
    obj = bpy.data.objects.new("Camera", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = spec.get("loc", [4, -4, 3])
    target = Vector(spec.get("target", [0, 0, 0.5]))
    direction = target - Vector(obj.location)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = obj
    return obj


def add_ground(size, materials):
    bpy.ops.mesh.primitive_plane_add(size=size)
    obj = bpy.context.active_object
    obj.name = "Ground"
    mat = make_material("GroundMat", {"color": [0.35, 0.36, 0.38], "roughness": 0.9})
    obj.data.materials.append(mat)
    return obj


def set_world(color):
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.color = color
    if hasattr(world, "use_nodes"):
        world.use_nodes = True
    node = world.node_tree.nodes.get("Background") if world.node_tree else None
    if node is not None:
        node.inputs["Color"].default_value = (*color, 1.0)


def render_preview(path, render):
    scene = bpy.context.scene
    engine = render.get("engine", "workbench")
    scene.render.engine = "CYCLES" if engine == "cycles" else "BLENDER_WORKBENCH"
    if engine == "cycles":
        scene.cycles.samples = render.get("samples", 32)
        scene.cycles.device = "CPU"
    else:
        scene.display.shading.light = "STUDIO"
        scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x = render.get("width", 640)
    scene.render.resolution_y = render.get("height", 480)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def export_glb(path, objects, compress=False):
    for other in bpy.context.view_layer.objects:
        other.select_set(False)
    for obj in objects:
        obj.select_set(True)
    options = {
        "filepath": path,
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": True,
        "export_cameras": False,
        "export_lights": False,
    }
    if compress:
        options["export_draco_mesh_compression_enable"] = True
        options["export_draco_mesh_compression_level"] = 6
    bpy.ops.export_scene.gltf(**options)


def summarize(objects):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    rows = []
    verts = 0
    tris = 0
    for obj in objects:
        if obj.type != "MESH":
            continue
        mesh = obj.evaluated_get(depsgraph).to_mesh()
        mesh.calc_loop_triangles()
        v = len(mesh.vertices)
        t = len(mesh.loop_triangles)
        obj.evaluated_get(depsgraph).to_mesh_clear()
        verts += v
        tris += t
        rows.append(
            {
                "name": obj.name,
                "verts": v,
                "tris": t,
                "dims": [round(d, 3) for d in obj.dimensions],
                "materials": [m.name for m in obj.data.materials if m],
            }
        )
    return {"objects": rows, "verts": verts, "tris": tris}


def build(spec, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    name = spec["name"]
    reset()
    materials = {key: make_material(key, value) for key, value in spec.get("materials", {}).items()}
    created = {}
    for item in spec.get("objects", []):
        created[item["name"]] = add_object(item, materials)
    for item in spec.get("objects", []):
        parent = item.get("parent")
        if parent:
            child = created[item["name"]]
            child.parent = created[parent]
            child.matrix_parent_inverse = created[parent].matrix_world.inverted()
    for modded in created.values():
        if modded.modifiers:
            apply_modifiers(modded)
    if spec.get("finish"):
        merged = finish_asset(name, list(created.values()))
        created = {name: merged}
    if spec.get("ground", True):
        add_ground(spec.get("ground_size", 40), materials)
    for i, light in enumerate(spec.get("lights", [{"type": "sun"}])):
        add_light(light, i)
    add_camera(spec.get("camera", {}))
    set_world(spec.get("world", [0.05, 0.05, 0.06]))
    exports = spec.get("export", {})
    result = {"name": name, "files": {}}
    if exports.get("blend", True):
        path = os.path.join(out_dir, f"{name}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=path)
        result["files"]["blend"] = path
    if exports.get("glb", True):
        path = os.path.join(out_dir, f"{name}.glb")
        export_glb(path, list(created.values()))
        result["files"]["glb"] = path
    if exports.get("preview", True):
        path = os.path.join(out_dir, f"{name}.png")
        render_preview(path, spec.get("render", {}))
        result["files"]["preview"] = path
    result["stats"] = summarize(list(created.values()))
    target = spec.get("target")
    if target:
        result["audit"] = audit(list(created.values()), target, result["files"].get("glb"))
    return result


ANGLES = {
    "persp": ((1.0, -1.0, 0.7), False),
    "front": ((0.0, -1.0, 0.0), True),
    "side": ((1.0, 0.0, 0.0), True),
    "top": ((0.0, 0.0, 1.0), True),
}


def scene_bounds():
    points = []
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH" and obj.name != "Ground":
            points += [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    if not points:
        return Vector((0, 0, 0)), 1.0
    low = Vector((min(p[i] for p in points) for i in range(3)))
    high = Vector((max(p[i] for p in points) for i in range(3)))
    return (low + high) / 2, max((high - low).length / 2, 0.1)


def render_angle(name, centre, radius, size, engine, path):
    direction, ortho = ANGLES[name]
    data = bpy.data.cameras.new("view")
    cam = bpy.data.objects.new("view", data)
    bpy.context.scene.collection.objects.link(cam)
    data.type = "ORTHO" if ortho else "PERSP"
    data.ortho_scale = radius * 2.3
    data.clip_end = 1000
    cam.location = centre + Vector(direction).normalized() * radius * (6 if ortho else 2.6)
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y" if name != "top" else "Y").to_euler()
    bpy.context.scene.camera = cam
    render_preview(path, {"engine": engine, "width": size, "height": size})
    bpy.data.objects.remove(cam)
    bpy.data.cameras.remove(data)


def contact_sheet(out, size, angles, engine):
    import tempfile

    import numpy as np

    names = [a for a in (angles or list(ANGLES)) if a in ANGLES][:4]
    centre, radius = scene_bounds()
    out = out or os.path.join(tempfile.gettempdir(), "bl-view.png")
    tiles = []
    for index, name in enumerate(names):
        path = os.path.join(tempfile.gettempdir(), f"bl-tile-{index}.png")
        render_angle(name, centre, radius, size, engine, path)
        image = bpy.data.images.load(path)
        tile = np.empty(size * size * 4, dtype=np.float32)
        image.pixels.foreach_get(tile)
        tiles.append(tile.reshape(size, size, 4))
        bpy.data.images.remove(image)
        os.unlink(path)
    cols = 2 if len(tiles) > 1 else 1
    rows = (len(tiles) + cols - 1) // cols
    sheet = np.zeros((rows * size, cols * size, 4), dtype=np.float32)
    sheet[..., 3] = 1.0
    for index, tile in enumerate(tiles):
        row, col = divmod(index, cols)
        y0 = (rows - 1 - row) * size
        sheet[y0 : y0 + size, col * size : (col + 1) * size] = tile
    image = bpy.data.images.new("sheet", cols * size, rows * size)
    image.pixels.foreach_set(sheet.reshape(-1))
    image.filepath_raw = out
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)
    return out


TARGETS = {
    "game": {"tris": 3000, "materials": 4, "kb": 512, "tex": 1024},
    "web": {"tris": 20000, "materials": 6, "kb": 2048, "tex": 2048},
    "app": {"tris": 50000, "materials": 8, "kb": 8192, "tex": 4096},
}
FLAT_EPS = 0.01


def audit(objects, target, glb_path=None):
    import bmesh

    limits = TARGETS[target]
    issues = []
    tris = 0
    materials = set()
    low = None
    high = None
    for obj in objects:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        tris += sum(len(p.vertices) - 2 for p in mesh.polygons)
        materials.update(m.name for m in mesh.materials if m)
        if any(abs(s - 1) > FLAT_EPS for s in obj.scale) or any(abs(r) > FLAT_EPS for r in obj.rotation_euler):
            issues.append(f"WARN {obj.name}: scale or rotation not applied")
        if " " in obj.name or obj.name[-4:-3] == "." and obj.name[-3:].isdigit():
            issues.append(f"WARN {obj.name}: rename (no spaces or .001 suffixes)")
        bm = bmesh.new()
        bm.from_mesh(mesh)
        open_edges = sum(1 for e in bm.edges if not e.is_manifold)
        bm.free()
        if open_edges:
            issues.append(f"WARN {obj.name}: {open_edges} open edges")
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        zs = [c.z for c in corners]
        low = min(zs) if low is None else min(low, min(zs))
        high = max(zs) if high is None else max(high, max(zs))
    if tris > limits["tris"]:
        issues.insert(0, f"FAIL tris {tris} > {limits['tris']} ({target})")
    if len(materials) > limits["materials"]:
        issues.insert(0, f"FAIL materials {len(materials)} > {limits['materials']} ({target})")
    if low is not None and abs(low) > FLAT_EPS:
        issues.append(f"WARN base not on origin plane (lowest z {low:.3f})")
    textures = {img.name: img.size[0] for img in bpy.data.images if img.users and img.size[0] and img.type == "IMAGE" and not img.name.startswith(("Render", "sheet", "view"))}
    big = [f"{n} {px}px" for n, px in textures.items() if px > limits["tex"]]
    if big:
        issues.insert(0, f"FAIL texture over {limits['tex']}px ({target}): " + ", ".join(big))
    if glb_path and os.path.exists(glb_path):
        kb = os.path.getsize(glb_path) / 1024
        if kb > limits["kb"]:
            issues.insert(0, f"FAIL glb {kb:.0f} KB > {limits['kb']} KB ({target})")
    height = 0 if low is None else high - low
    verdict = "FAIL" if any(i.startswith("FAIL") for i in issues) else "pass"
    summary = f"{verdict} {target}: {tris} tris, {len(materials)} materials, height {height:.2f} m"
    return [summary] + issues


def finish_asset(name, objects, join=True):
    meshes = [o for o in objects if o.type == "MESH"]
    for obj in meshes:
        select_only(obj)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if join and len(meshes) > 1:
        for other in bpy.context.view_layer.objects:
            other.select_set(False)
        for obj in meshes:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    points = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    centre_x = sum(p.x for p in points) / 8
    centre_y = sum(p.y for p in points) / 8
    base = min(p.z for p in points)
    bpy.context.scene.cursor.location = (centre_x, centre_y, base)
    select_only(obj)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    obj.location = (0, 0, 0)
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    return obj


def shot(path, size, engine, transparent, samples):
    scene = bpy.context.scene
    centre, radius = scene_bounds()
    if scene.camera is None:
        data = bpy.data.cameras.new("Camera")
        cam = bpy.data.objects.new("Camera", data)
        scene.collection.objects.link(cam)
        cam.location = centre + Vector((1.0, -1.0, 0.7)).normalized() * radius * 2.8
        cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.camera = cam
    scene.render.film_transparent = transparent
    render_preview(path, {"engine": engine, "width": size, "height": size, "samples": samples})
    scene.render.film_transparent = False
    return path
