import math
import os

import bpy
import numpy as np

import blk

MARGIN_PX = 4
AO_STRENGTH = 0.6
EMIT_EPS = 0.001


def principled(mat):
    if not mat.node_tree:
        return None
    for node in mat.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            return node
    return None


def socket_value(mat, name, fallback):
    node = principled(mat)
    if node is None or name not in node.inputs:
        return fallback
    return node.inputs[name].default_value


def uv_unwrap(obj, margin):
    mesh = obj.data
    for layer in list(mesh.uv_layers):
        mesh.uv_layers.remove(layer)
    mesh.uv_layers.new(name="atlas")
    blk.select_only(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")


def new_image(name, size, colorspace):
    image = bpy.data.images.new(name, size, size, alpha=True)
    image.colorspace_settings.name = colorspace
    return image


def bake_node(mat, image):
    tree = mat.node_tree
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    tree.nodes.active = node
    return node


def set_target(nodes, image):
    for node in nodes:
        node.image = image
        node.id_data.nodes.active = node


def run_bake(bake_type, **options):
    bpy.ops.object.bake(type=bake_type, margin=MARGIN_PX, margin_type="EXTEND", use_clear=True, **options)


def bake_channel(mats, nodes, image, getter):
    saved = []
    for mat in mats:
        tree = mat.node_tree
        out = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
        links = out.inputs["Surface"].links
        source = links[0].from_socket if links else None
        emit = tree.nodes.new("ShaderNodeEmission")
        r, g, b = getter(mat)
        emit.inputs["Color"].default_value = (r, g, b, 1.0)
        tree.links.new(emit.outputs["Emission"], out.inputs["Surface"])
        saved.append((tree, out, source, emit))
    set_target(nodes, image)
    run_bake("EMIT")
    for tree, out, source, emit in saved:
        tree.nodes.remove(emit)
        if source is not None:
            tree.links.new(source, out.inputs["Surface"])


def read(image):
    size = image.size[0]
    flat = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(flat)
    return flat.reshape(size, size, 4)


def write(image, array, path):
    image.pixels.foreach_set(array.reshape(-1))
    image.filepath_raw = path
    image.file_format = "PNG"
    image.save()


def grey(value):
    return (value, value, value)


def any_emission(mats):
    for mat in mats:
        node = principled(mat)
        if node is not None and node.inputs["Emission Strength"].default_value > EMIT_EPS:
            color = node.inputs["Emission Color"].default_value
            if max(color[0], color[1], color[2]) > EMIT_EPS:
                return True
    return False


def emission_of(mat):
    node = principled(mat)
    if node is None or node.inputs["Emission Strength"].default_value <= EMIT_EPS:
        return grey(0.0)
    color = node.inputs["Emission Color"].default_value
    return (color[0], color[1], color[2])


def atlas_material(name, albedo, orm, emit, has_alpha):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = principled(mat)
    base = tree.nodes.new("ShaderNodeTexImage")
    base.image = albedo
    tree.links.new(base.outputs["Color"], bsdf.inputs["Base Color"])
    if has_alpha:
        tree.links.new(base.outputs["Alpha"], bsdf.inputs["Alpha"])
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        elif hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    packed = tree.nodes.new("ShaderNodeTexImage")
    packed.image = orm
    split = tree.nodes.new("ShaderNodeSeparateColor")
    tree.links.new(packed.outputs["Color"], split.inputs["Color"])
    tree.links.new(split.outputs["Green"], bsdf.inputs["Roughness"])
    tree.links.new(split.outputs["Blue"], bsdf.inputs["Metallic"])
    if emit is not None:
        glow = tree.nodes.new("ShaderNodeTexImage")
        glow.image = emit
        tree.links.new(glow.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
    return mat


def bake_asset(obj, size, samples, out_dir, ao):
    os.makedirs(out_dir, exist_ok=True)
    name = obj.name
    mats = [m for m in obj.data.materials if m and m.node_tree]
    if not mats:
        raise ValueError(f"{name} has no materials to bake")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    uv_unwrap(obj, 0.004)
    albedo = new_image(f"{name}_albedo", size, "sRGB")
    orm = new_image(f"{name}_orm", size, "Non-Color")
    work = new_image(f"{name}_work", size, "Non-Color")
    nodes = [bake_node(mat, albedo) for mat in mats]
    blk.select_only(obj)
    set_target(nodes, albedo)
    run_bake("DIFFUSE", pass_filter={"COLOR"})
    color = read(albedo)
    bake_channel(mats, nodes, work, lambda m: grey(socket_value(m, "Alpha", 1.0)))
    alpha = read(work)[..., 0]
    has_alpha = bool((alpha < 0.999).any())
    bake_channel(mats, nodes, work, lambda m: grey(socket_value(m, "Roughness", 0.5)))
    rough = read(work)[..., 0]
    bake_channel(mats, nodes, work, lambda m: grey(socket_value(m, "Metallic", 0.0)))
    metal = read(work)[..., 0]
    occlusion = np.ones_like(rough)
    if ao:
        set_target(nodes, work)
        run_bake("AO")
        occlusion = read(work)[..., 0]
        color[..., :3] *= (1.0 - AO_STRENGTH + AO_STRENGTH * occlusion)[..., None]
    color[..., 3] = alpha
    emit_image = None
    if any_emission(mats):
        emit_image = new_image(f"{name}_emit", size, "sRGB")
        bake_channel(mats, nodes, emit_image, emission_of)
    for mat, node in zip(mats, nodes):
        mat.node_tree.nodes.remove(node)
    packed = np.stack([occlusion, rough, metal, np.ones_like(rough)], axis=-1)
    files = {}
    files["albedo"] = os.path.join(out_dir, f"{name}_albedo.png")
    write(albedo, color, files["albedo"])
    files["orm"] = os.path.join(out_dir, f"{name}_orm.png")
    write(orm, packed, files["orm"])
    if emit_image is not None:
        files["emit"] = os.path.join(out_dir, f"{name}_emit.png")
        emit_image.filepath_raw = files["emit"]
        emit_image.file_format = "PNG"
        emit_image.save()
    bpy.data.images.remove(work)
    final = atlas_material(f"{name}_atlas", albedo, orm, emit_image, has_alpha)
    obj.data.materials.clear()
    obj.data.materials.append(final)
    for mat in mats:
        if mat.users == 0:
            bpy.data.materials.remove(mat)
    return {"files": files, "materials_before": len(mats), "size": size, "alpha": has_alpha}
