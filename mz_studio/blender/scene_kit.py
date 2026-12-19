"""Small helpers for building scenes interactively through Blender MCP (or scripts).

    import sys; sys.path.insert(0, "/path/to/mz_studio/blender"); import scene_kit as K
"""
import math
import random

import bpy
from mathutils import Vector


def mat(name, color, rough=0.6, metal=0.0, emit=0.0, emit_color=None):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*(emit_color or color), 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def world_bbox(objs):
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != "MESH":
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w))
            mx = Vector(map(max, mx, w))
    return mn, mx


def load_model(path, size, name, face="+x", align_length=True):
    """Import a GLB/glTF, wrap it in an empty `name`, scale so the largest dimension
    is `size` metres, centre it on XY, put its base on z=0 and (optionally) turn it so
    its longest horizontal side runs along X. `face` rotates 180 deg when the model's
    front points to -X ("-x")."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.animation_data:
            o.animation_data_clear()
    tops = [o for o in new if o.parent is None or o.parent not in new]
    pivot = bpy.data.objects.new(name + "_pivot", None)
    bpy.context.scene.collection.objects.link(pivot)
    for o in tops:
        o.parent = pivot
    bpy.context.view_layer.update()
    mn, mx = world_bbox(new)
    d = mx - mn
    if align_length and d.y > d.x * 1.15:
        pivot.rotation_euler.z = math.pi / 2
    if face == "-x":
        pivot.rotation_euler.z += math.pi
    bpy.context.view_layer.update()
    mn, mx = world_bbox(new)
    d = mx - mn
    s = size / max(d.x, d.y, d.z, 1e-6)
    pivot.scale = (s, s, s)
    bpy.context.view_layer.update()
    mn, mx = world_bbox(new)
    c = (mn + mx) / 2
    pivot.location = (-c.x, -c.y, -mn.z)
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    pivot.parent = root
    bpy.context.view_layer.update()
    mn, mx = world_bbox(new)
    root["size"] = [round(v, 3) for v in (mx - mn)]
    return root


def building(name, w, d, h, loc, seed=0, night=False):
    """Facade with window grid (emissive at night) and a lit ground-floor shop."""
    r = random.Random(seed)
    tone = r.choice([(0.62, 0.6, 0.56), (0.45, 0.42, 0.4), (0.7, 0.66, 0.58), (0.35, 0.37, 0.4), (0.55, 0.5, 0.45)])
    wall = mat(f"wall_{seed % 5}", tone, 0.8)
    glass = mat("window_glass", (0.08, 0.12, 0.16), 0.08, 0.6)
    lit = mat("window_lit", (1.0, 0.75, 0.45), 0.3, emit=4.0 if night else 0.6)
    shop = mat("shop_glow", (1.0, 0.85, 0.6), 0.3, emit=6.0 if night else 1.2)
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, h / 2))
    body = bpy.context.active_object
    body.name = name + "_body"
    body.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    body.data.materials.append(wall)
    body.parent = root
    # windows on the street-facing side (local -Y), one array object per facade
    floors = max(1, int((h - 4.5) / 3.2))
    cols = max(1, int(w / 2.6))
    for i, m in ((0, glass), (1, lit)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(-w / 2 + 1.3, -d / 2 - 0.03, 5.6))
        win = bpy.context.active_object
        win.name = f"{name}_win{i}"
        win.scale = (1.3, 0.08, 1.7)
        bpy.ops.object.transform_apply(scale=True)
        win.data.materials.append(m)
        win.parent = root
        a1 = win.modifiers.new("cols", "ARRAY")
        a1.use_relative_offset = False
        a1.use_constant_offset = True
        a1.constant_offset_displace = (2.6, 0, 0)
        a1.count = cols
        a2 = win.modifiers.new("floors", "ARRAY")
        a2.use_relative_offset = False
        a2.use_constant_offset = True
        a2.constant_offset_displace = (0, 0, 3.2)
        a2.count = floors
        if i == 1:      # lit windows: a sparse subset, offset half a step
            win.location.z += 3.2 * r.randint(0, 2)
            a2.count = max(1, floors // 3)
            a2.constant_offset_displace = (0, 0, 9.6)
            a1.constant_offset_displace = (5.2, 0, 0)
            a1.count = max(1, cols // 2)
            win.location.x += 2.6 * r.randint(0, 1)
            win.location.y -= 0.01
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -d / 2 - 0.05, 1.7))
    s = bpy.context.active_object
    s.name = name + "_shop"
    s.scale = (w * 0.85, 0.1, 2.6)
    bpy.ops.object.transform_apply(scale=True)
    s.data.materials.append(shop)
    s.parent = root
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -d / 2 - 0.6, 3.3))
    aw = bpy.context.active_object
    aw.name = name + "_awning"
    aw.scale = (w * 0.9, 1.2, 0.12)
    bpy.ops.object.transform_apply(scale=True)
    aw.data.materials.append(mat(f"awning_{seed % 3}", [(0.5, 0.1, 0.08), (0.08, 0.25, 0.4), (0.15, 0.3, 0.12)][seed % 3], 0.7))
    aw.parent = root
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, h + 0.4))
    cap = bpy.context.active_object
    cap.name = name + "_roof"
    cap.scale = (w + 0.4, d + 0.4, 0.8)
    bpy.ops.object.transform_apply(scale=True)
    cap.data.materials.append(mat("roof_cap", (0.25, 0.25, 0.26), 0.7))
    cap.parent = root
    return root


def streetlight(name, loc, facing=1, energy=0.0):
    pole = mat("pole_metal", (0.12, 0.12, 0.13), 0.35, 0.9)
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=7, location=(0, 0, 3.5), vertices=10)
    p = bpy.context.active_object
    p.data.materials.append(pole)
    p.parent = root
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, facing * 1.0, 7))
    arm = bpy.context.active_object
    arm.scale = (0.12, 2.0, 0.1)
    bpy.ops.object.transform_apply(scale=True)
    arm.data.materials.append(pole)
    arm.parent = root
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, facing * 1.9, 6.9))
    head = bpy.context.active_object
    head.scale = (0.35, 0.6, 0.12)
    bpy.ops.object.transform_apply(scale=True)
    head.data.materials.append(mat("lamp_head", (1, 0.85, 0.6), 0.3, emit=8 if energy else 0.5))
    head.parent = root
    if energy:
        L = bpy.data.lights.new(name + "_light", "SPOT")
        L.energy = energy
        L.spot_size = math.radians(110)
        L.spot_blend = 0.8
        L.color = (1.0, 0.82, 0.6)
        lo = bpy.data.objects.new(name + "_light", L)
        bpy.context.scene.collection.objects.link(lo)
        lo.parent = root
        lo.location = (0, facing * 1.9, 6.8)
    return root


def drive(obj, x0, x1, f0, f1):
    """Constant-speed move along X between frames (linear keys)."""
    obj.location.x = x0
    obj.keyframe_insert("location", index=0, frame=f0)
    obj.location.x = x1
    obj.keyframe_insert("location", index=0, frame=f1)
    linear(obj)


def linear(obj):
    """Make every keyframe of obj linear (works with Blender 4.4+ layered actions)."""
    ad = obj.animation_data
    if not ad or not ad.action:
        return
    curves = []
    try:
        curves = list(ad.action.fcurves)
    except AttributeError:
        pass
    if not curves:
        try:
            from bpy_extras import anim_utils
            cb = anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)
            curves = list(cb.fcurves) if cb else []
        except Exception:
            curves = []
    for fc in curves:
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"
