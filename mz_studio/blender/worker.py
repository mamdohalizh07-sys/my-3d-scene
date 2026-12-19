"""Scene builder + renderer (runs in the bpy interpreter).

  worker.py <scene_spec.json>

The spec (written by core/pipeline.py) contains everything needed, with all
assets already downloaded:
  {id, duration, fps, width, height, samples, bounces, environment, time, mood,
   camera, hdri, textures:{ground:{diffuse,normal,rough}}, objects:[{concept,
   kind, size, count, role, glb}], dressing:[{concept, kind, size, count, zone, glb}],
   out_blend, out_glb, frames_dir, still (optional png path), render (bool)}
"""
import json
import math
import os
import random
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import procedural  # noqa: E402

T0 = time.time()


def log(*a):
    print(f"[worker {time.time() - T0:6.1f}s]", *a, flush=True)


# --------------------------------------------------------------------------- setup
def setup_render(spec):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = spec["samples"]
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.06
    cy.use_denoising = True
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    cy.max_bounces = spec["bounces"]
    cy.diffuse_bounces = min(2, spec["bounces"])
    cy.glossy_bounces = min(2, spec["bounces"])
    cy.transmission_bounces = spec["bounces"]
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.blur_glossy = 1.0
    sc.render.use_persistent_data = True
    sc.render.resolution_x = spec["width"]
    sc.render.resolution_y = spec["height"]
    sc.render.resolution_percentage = 100
    sc.render.fps = spec["fps"]
    sc.frame_start = 1
    sc.frame_end = max(2, int(round(spec["duration"] * spec["fps"])))
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.use_overwrite = False        # resume an interrupted render
    sc.render.use_placeholder = True
    sc.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            continue
    sc.render.use_motion_blur = False
    return sc


def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links


def setup_world(spec):
    w = bpy.data.worlds.new("MZ_World")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt, links = w.node_tree.nodes, w.node_tree.links
    bg = nt.get("Background")
    out = nt.get("World Output")
    env, tod = spec["environment"], spec["time"]
    if env == "space":
        # black sky with procedural stars
        tc = nt.new("ShaderNodeTexCoord")
        vor = nt.new("ShaderNodeTexVoronoi")
        vor.inputs["Scale"].default_value = 350
        ramp = nt.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
        ramp.color_ramp.elements[1].position = 0.04
        ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
        links.new(tc.outputs["Generated"], vor.inputs["Vector"])
        links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 2.0
        return
    if spec.get("hdri") and os.path.exists(spec["hdri"]):
        tex = nt.new("ShaderNodeTexEnvironment")
        tex.image = bpy.data.images.load(spec["hdri"])
        mapping = nt.new("ShaderNodeMapping")
        tc = nt.new("ShaderNodeTexCoord")
        mapping.inputs["Rotation"].default_value[2] = math.radians(spec.get("hdri_rot", 0))
        links.new(tc.outputs["Generated"], mapping.inputs["Vector"])
        links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
        links.new(tex.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = {"night": 0.15, "sunset": 0.9}.get(tod, 1.0) * (0.6 if env == "indoor" else 1)
    else:
        sky = {"night": (0.01, 0.015, 0.04), "sunset": (0.9, 0.45, 0.25)}.get(tod, (0.45, 0.65, 0.95))
        bg.inputs["Color"].default_value = (*sky, 1)
        bg.inputs["Strength"].default_value = 1.0


def setup_lights(spec, S):
    tod, env = spec["time"], spec["environment"]
    sun_data = bpy.data.lights.new("Sun", "SUN")
    if tod == "night":
        sun_data.energy, sun_data.color, elev = 0.25, (0.6, 0.7, 1.0), 40
    elif tod == "sunset":
        sun_data.energy, sun_data.color, elev = 3.0, (1.0, 0.6, 0.35), 9
    else:
        sun_data.energy, sun_data.color, elev = 3.5, (1.0, 0.96, 0.9), 50
    if env == "space":
        sun_data.energy, sun_data.color, elev = 5, (1, 0.98, 0.95), 20
    sun_data.angle = math.radians(1.5)
    sun = bpy.data.objects.new("Sun", sun_data)
    sun.rotation_euler = (math.radians(90 - elev), 0, math.radians(-35))
    bpy.context.scene.collection.objects.link(sun)
    if env == "indoor" or tod == "night":
        # soft key light near the hero so it reads at night / indoors
        a = bpy.data.lights.new("Key", "AREA")
        a.energy = 120 * max(1.0, S) ** 2 if env == "indoor" else 12 * max(1.0, S) ** 2
        a.size = max(1.0, S)
        a.color = (1.0, 0.92, 0.8)
        key = bpy.data.objects.new("Key", a)
        key.location = (-S * 1.2, -S * 1.5, S * 1.5 + 2)
        bpy.context.scene.collection.objects.link(key)
        c = key.constraints.new("TRACK_TO")
        tgt = bpy.data.objects.new("KeyTarget", None)
        bpy.context.scene.collection.objects.link(tgt)
        tgt.location = (0, 0, S * 0.3)
        c.target = tgt


def textured_material(name, tex, scale, fallback_color, rough=0.8):
    m, nt, links = node_mat(name)
    bsdf = nt.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    if tex and tex.get("diffuse"):
        tc = nt.new("ShaderNodeTexCoord")
        mp = nt.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale, scale, scale)
        links.new(tc.outputs["UV"], mp.inputs["Vector"])
        d = nt.new("ShaderNodeTexImage")
        d.image = bpy.data.images.load(tex["diffuse"])
        links.new(mp.outputs["Vector"], d.inputs["Vector"])
        links.new(d.outputs["Color"], bsdf.inputs["Base Color"])
        if tex.get("rough"):
            r = nt.new("ShaderNodeTexImage")
            r.image = bpy.data.images.load(tex["rough"])
            r.image.colorspace_settings.name = "Non-Color"
            links.new(mp.outputs["Vector"], r.inputs["Vector"])
            links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
        if tex.get("normal"):
            n = nt.new("ShaderNodeTexImage")
            n.image = bpy.data.images.load(tex["normal"])
            n.image.colorspace_settings.name = "Non-Color"
            nm = nt.new("ShaderNodeNormalMap")
            links.new(mp.outputs["Vector"], n.inputs["Vector"])
            links.new(n.outputs["Color"], nm.inputs["Color"])
            links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    else:
        bsdf.inputs["Base Color"].default_value = (*fallback_color, 1)
    return m


def plane(name, size, loc=(0, 0, 0), material=None, subdiv=0):
    if subdiv:
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=subdiv, y_subdivisions=subdiv, size=size, location=loc)
    else:
        bpy.ops.mesh.primitive_plane_add(size=size, location=loc)
    o = bpy.context.active_object
    o.name = name
    if material:
        o.data.materials.append(material)
    return o


GROUND_COLORS = {"city": (0.12, 0.12, 0.13), "desert": (0.76, 0.6, 0.4), "nature": (0.2, 0.35, 0.12),
                 "construction": (0.4, 0.33, 0.25), "indoor": (0.5, 0.35, 0.22), "sea": (0.02, 0.1, 0.18)}


def setup_ground(spec, S):
    env = spec["environment"]
    tex = (spec.get("textures") or {}).get("ground")
    size = max(600, S * 40)
    if env == "space":
        return
    if env == "sea":
        m, nt, links = node_mat("Water")
        b = nt.get("Principled BSDF")
        b.inputs["Base Color"].default_value = (0.005, 0.04, 0.07, 1)
        b.inputs["Roughness"].default_value = 0.12
        b.inputs["Specular IOR Level"].default_value = 0.6
        tc = nt.new("ShaderNodeTexCoord")
        noise = nt.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 0.6
        noise.inputs["Detail"].default_value = 10
        bump = nt.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.6
        bump.inputs["Distance"].default_value = 0.4
        links.new(tc.outputs["Object"], noise.inputs["Vector"])
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], b.inputs["Normal"])
        plane("Sea", size, material=m)
        return
    gmat = textured_material("Ground", tex, size / 6.0, GROUND_COLORS.get(env, (0.3, 0.3, 0.3)))
    if env == "desert":
        g = plane("Ground", size, material=gmat, subdiv=160)
        t = bpy.data.textures.new("dunes", "CLOUDS")
        t.noise_scale = 40
        d = g.modifiers.new("dunes", "DISPLACE")
        d.texture = t
        d.strength = 6
        d.mid_level = 0.6
        for p in g.data.polygons:
            p.use_smooth = True
    else:
        plane("Ground", size, material=gmat)
    if env == "city":
        road = textured_material("Road", None, 1, (0.04, 0.04, 0.045), 0.6)
        plane("Road", 1, (0, 0, 0.02), road).scale = (size, 14, 1)
        mark = textured_material("Marking", None, 1, (0.9, 0.9, 0.85), 0.5)
        for i in range(-60, 61):
            plane(f"dash_{i}", 1, (i * 8, 0, 0.03), mark).scale = (3.5, 0.18, 1)
        walk = textured_material("Sidewalk", tex, 40, (0.2, 0.2, 0.2), 0.9)
        for sy in (-1, 1):
            plane(f"walk_{sy}", 1, (0, sy * 9.5, 0.1), walk).scale = (size, 5, 1)
    if env == "indoor":
        wall = textured_material("Wall", None, 1, (0.85, 0.82, 0.76), 0.9)
        R = max(6, S * 4)
        back = plane("WallBack", 1, (0, R, R / 2), wall)
        back.scale = (R * 2.5, R, 1)
        back.rotation_euler = (math.pi / 2, 0, 0)
        side = plane("WallSide", 1, (R * 1.2, 0, R / 2), wall)
        side.scale = (R * 2.5, R, 1)
        side.rotation_euler = (math.pi / 2, 0, math.pi / 2)


# --------------------------------------------------------------------------- assets
_COLL_CACHE = {}


def load_asset(glb, concept):
    """Import a GLB once into a hidden collection; return (collection, bbox_min, bbox_max)."""
    key = glb or ("procedural:" + concept)
    if key in _COLL_CACHE:
        return _COLL_CACHE[key]
    coll = bpy.data.collections.new(f"asset_{concept}_{len(_COLL_CACHE)}")
    bpy.context.scene.collection.children.link(coll)
    before = set(bpy.data.objects)
    try:
        if glb and os.path.exists(glb):
            bpy.ops.import_scene.gltf(filepath=glb)
        else:
            raise RuntimeError("missing glb")
    except Exception as e:
        log(f"import failed for {concept} ({e}); using procedural")
        procedural.build(concept)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
        if o.animation_data:
            o.animation_data_clear()
    # bounding box of all meshes in world space
    bpy.context.view_layer.update()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in new:
        if o.type != "MESH":
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w))
            mx = Vector(map(max, mx, w))
    if mn.x > mx.x:
        mn, mx = Vector((-0.5, -0.5, 0)), Vector((0.5, 0.5, 1))
    # hide the source collection from rendering; instances will display it
    lc = bpy.context.view_layer.layer_collection.children[coll.name]
    lc.exclude = True
    _COLL_CACHE[key] = (coll, mn, mx)
    return _COLL_CACHE[key]


def instance(item, idx=0):
    """Create a normalized collection instance: base at z=0, centered, scaled to item['size']."""
    coll, mn, mx = load_asset(item.get("glb"), item["concept"])
    dims = mx - mn
    longest = max(dims.x, dims.y, dims.z, 1e-4)
    rng = random.Random(hash((item["concept"], idx)))
    jitter = rng.uniform(0.85, 1.15) if item.get("kind") in ("nature", "building") else 1.0
    s = item["size"] / longest * jitter
    # Models whose longest side is along Y face sideways; rotate so length is along X
    yaw = math.pi / 2 if (dims.y > dims.x * 1.3 and item.get("kind") in ("vehicle", "aircraft", "boat")) else 0.0
    root = bpy.data.objects.new(f"{item['concept']}_{idx}", None)
    bpy.context.scene.collection.objects.link(root)
    inst = bpy.data.objects.new(f"{item['concept']}_{idx}_mesh", None)
    inst.instance_type = "COLLECTION"
    inst.instance_collection = coll
    bpy.context.scene.collection.objects.link(inst)
    inst.parent = root
    center = (mn + mx) / 2
    inst.scale = (s, s, s)
    inst.location = (-center.x * s, -center.y * s, -mn.z * s)
    rot_root = bpy.data.objects.new(f"{item['concept']}_{idx}_yaw", None)
    bpy.context.scene.collection.objects.link(rot_root)
    rot_root.parent = root
    inst.parent = rot_root
    rot_root.rotation_euler = (0, 0, yaw)
    root["size_m"] = item["size"] * jitter
    root["height_m"] = (dims.z if not yaw else dims.z) * s
    return root


# --------------------------------------------------------------------------- layout + animation
def key(obj, frame, **props):
    for k, v in props.items():
        setattr(obj, k, v)
        obj.keyframe_insert(data_path=k, frame=frame)


def set_interp(kind):
    try:
        bpy.context.preferences.edit.keyframe_new_interpolation_type = kind
    except Exception:
        pass


def layout(spec):
    sc = bpy.context.scene
    F = sc.frame_end
    fps = spec["fps"]
    dur = F / fps
    env = spec["environment"]
    tense = spec.get("mood") == "tense"
    objs = spec["objects"]
    hero_item = objs[0]
    S = hero_item["size"]
    placed = []
    rng = random.Random(spec["id"] * 7919)

    surface_item = next((o for o in objs if o["concept"] in ("table", "bench")), None)
    small_hero = surface_item is not None and objs[0] is not surface_item and objs[0]["size"] < 0.8
    if small_hero:   # move the table to the centre so the hero can stand on it
        objs = [objs[0], surface_item] + [o for o in objs[1:] if o is not surface_item]
    surface = None
    on_top = 0
    hero_root = None
    convoy = []
    vehicle_i = 0
    char_i = 0
    prop_i = 0
    for oi, item in enumerate(objs):
        for c in range(item.get("count", 1)):
            root = instance(item, idx=oi * 10 + c)
            kind = item.get("kind", "prop")
            sz = root["size_m"]
            is_hero = oi == 0 and c == 0
            if is_hero:
                hero_root = root
            x = y = z = 0.0
            yaw = 0.0
            motion = None
            if kind in ("vehicle", "aircraft", "boat"):
                if not is_hero:
                    vehicle_i += 1
                    gap = S / 2 + sz / 2 + 3.0 + vehicle_i * 1.5
                    x = gap * (1 if vehicle_i % 2 else -1) * ((vehicle_i + 1) // 2)
                    y = 1.9 * (1 if vehicle_i % 2 else -1) if env == "city" else rng.uniform(-sz, sz) * 0.5
                    convoy.append((x, sz))
                else:
                    y = -1.9 if env == "city" else 0
                if kind == "aircraft":
                    z = max(12.0, sz * 0.8) if env != "space" else 0
                speed = {"vehicle": 13 if tense else 7, "aircraft": 28, "boat": 2.5}[kind]
                if env == "space":
                    speed = 6
                motion = ("drive", speed)
            elif kind == "character":
                char_i += 1
                r = S * 0.6 + 2.2 + char_i * 0.6
                a = math.radians(-90 + (char_i * 47) % 140 - 70)
                x, y = (math.cos(a) * r, math.sin(a) * r) if not is_hero else (0, 0)
                yaw = rng.uniform(-math.pi, math.pi)
                if env == "city" and not is_hero:
                    y = -9.5 + rng.uniform(-1, 1)
                    x = rng.uniform(-12, 12)
                motion = ("idle", 0)
            elif kind == "flyer":
                motion = ("circle", 0)
                z = S * 1.5 + 4
            elif kind == "building":
                if not is_hero:
                    a = rng.uniform(math.radians(30), math.radians(150))
                    r = S * 1.2 + sz * 0.8 + 20
                    x, y = math.cos(a) * r, math.sin(a) * r
                    yaw = rng.uniform(0, math.pi)
            elif kind == "nature":
                if not is_hero:
                    for _ in range(30):
                        a = rng.uniform(0, 2 * math.pi)
                        r = rng.uniform(S * 0.8 + 6, S * 3 + 40)
                        x, y = math.cos(a) * r, math.sin(a) * r
                        if not (env == "city" and abs(y) < 13):
                            break
                    yaw = rng.uniform(0, 2 * math.pi)
            else:  # prop
                if not is_hero:
                    prop_i += 1
                    a = math.radians(-60 + prop_i * 70)
                    r = S * 0.7 + sz + 0.5
                    x, y = math.cos(a) * r, math.sin(a) * r
                    yaw = rng.uniform(0, 2 * math.pi)
                else:
                    motion = ("turntable", 0)
            if small_hero and item is surface_item and c == 0:
                x, y, yaw, motion = 0.0, 0.0, 0.0, None
                surface = root
            elif small_hero and surface is not None and kind == "prop" and sz < 0.8 and on_top < 4:
                on_top += 1
                tw = surface["size_m"]
                x, y = ((-1) ** on_top) * tw * 0.25, -0.12 * tw * (on_top % 2)
                z = surface["height_m"]
                yaw = rng.uniform(-0.6, 0.6)
                motion = None
            if env == "sea" and kind not in ("aircraft", "flyer"):
                z -= root["height_m"] * (0.12 if kind == "boat" else 0.0)
            root.location = (x, y, z)
            root.rotation_euler = (0, 0, yaw)
            root["kind"] = kind
            animate(root, motion, F, dur, rng)
            placed.append(root)
    # framing: when several vehicles move together, frame the whole convoy
    frame = dict(cx=0.0, size=S)
    if small_hero and surface is not None:
        hero_root.location.z = surface["height_m"]
        frame = dict(cx=0.0, size=max(S * 1.6, surface["size_m"] * 0.7))
    if convoy and objs[0].get("kind") in ("vehicle", "aircraft", "boat"):
        lo = min([-S / 2] + [x - sz / 2 for x, sz in convoy])
        hi = max([S / 2] + [x + sz / 2 for x, sz in convoy])
        frame = dict(cx=(lo + hi) / 2, size=max(S, (hi - lo) * 0.7))
    if hero_root is not None:
        hero_root["frame_cx"] = frame["cx"]
        hero_root["frame_size"] = frame["size"]
    if spec["time"] == "night" or env == "space":
        for r in placed:
            if r.get("kind") == "vehicle" or "car" in r.name or "truck" in r.name or "bus" in r.name:
                add_headlights(r)
    return hero_root, S, placed


def add_headlights(root):
    size = root["size_m"]
    for side in (-1, 1):
        d = bpy.data.lights.new(f"{root.name}_head", "SPOT")
        d.energy = 400 * max(1.0, size / 4.5)
        d.spot_size = math.radians(55)
        d.spot_blend = 0.6
        d.color = (1.0, 0.93, 0.8)
        o = bpy.data.objects.new(d.name, d)
        bpy.context.scene.collection.objects.link(o)
        o.parent = root
        o.location = (size * 0.5, side * size * 0.15, root["height_m"] * 0.35)
        o.rotation_euler = (0, math.radians(-85), 0)   # aim forward (+X), slightly down


def animate(root, motion, F, dur, rng):
    if not motion:
        return
    kind, speed = motion
    x0, y0, z0 = root.location
    if kind == "drive":
        set_interp("LINEAR")
        d = speed * dur
        key(root, 1, location=(x0 - d / 2, y0, z0))
        key(root, F, location=(x0 + d / 2, y0, z0))
        set_interp("BEZIER")
    elif kind == "idle":
        for f in range(1, F + 1, 24):
            key(root, f, rotation_euler=(0, 0, root.rotation_euler.z + rng.uniform(-0.15, 0.15)))
    elif kind == "turntable":
        key(root, 1, rotation_euler=(0, 0, 0))
        key(root, F, rotation_euler=(0, 0, math.radians(45)))
    elif kind == "circle":
        for i, f in enumerate(range(1, F + 1, 12)):
            a = i * 0.25
            key(root, f, location=(math.cos(a) * 6, math.sin(a) * 6, z0 + math.sin(a * 2)))


def scatter_dressing(spec, S):
    env = spec["environment"]
    rng = random.Random(spec["id"] * 104729)
    for di, item in enumerate(spec.get("dressing", [])):
        zone = item.get("zone", "scatter")
        for c in range(item.get("count", 1)):
            root = instance(item, idx=1000 + di * 50 + c)
            sz = root["size_m"]
            if zone == "roadside":
                x = -90 + c * (180 / max(1, item["count"])) + rng.uniform(-3, 3)
                y = (12.5 + sz * 0.3) * (1 if c % 2 else -1)
                yaw = 0 if y > 0 else math.pi
            elif zone == "background":
                for _ in range(30):
                    a = rng.uniform(math.radians(15), math.radians(165))
                    r = rng.uniform(S * 2 + 35, S * 3 + 140)
                    x, y = math.cos(a) * r, math.sin(a) * r
                    if not (env == "city" and abs(y) < 20 + sz * 0.6):
                        break
                yaw = rng.uniform(0, math.pi)
            else:  # scatter all around (also behind the camera for reflections)
                for _ in range(30):
                    a = rng.uniform(0, 2 * math.pi)
                    r = rng.uniform(S * 1.2 + 10, S * 3 + 90)
                    x, y = math.cos(a) * r, math.sin(a) * r
                    if not (env == "city" and abs(y) < 14):
                        break
                yaw = rng.uniform(0, 2 * math.pi)
            root.location = (x, y, -0.05)
            root.rotation_euler = (0, 0, yaw)
            if item["concept"] in ("streetlight", "lighthouse") and spec["time"] in ("night", "sunset"):
                d = bpy.data.lights.new(f"lamp_{di}_{c}", "POINT")
                d.energy = 1500 if spec["time"] == "night" else 500
                d.color = (1.0, 0.8, 0.55)
                d.shadow_soft_size = 0.5
                lo = bpy.data.objects.new(d.name, d)
                bpy.context.scene.collection.objects.link(lo)
                lo.parent = root
                lo.location = (0, 0, sz * 0.92)


# --------------------------------------------------------------------------- camera
def setup_camera(spec, hero, S):
    sc = bpy.context.scene
    F = sc.frame_end
    move = spec.get("camera", "orbit")
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.sensor_fit = "AUTO"
    cam_data.lens = 26 if move in ("flyover", "pull_out", "crane") else 32
    cam_data.clip_start = 0.05 if S < 2 else 0.2
    cam_data.clip_end = 5000
    cam = bpy.data.objects.new("Camera", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam

    # rig follows the hero's location (so moving vehicles stay framed)
    rig = bpy.data.objects.new("CamRig", None)
    sc.collection.objects.link(rig)
    if hero is not None:
        c = rig.constraints.new("COPY_LOCATION")
        c.target = hero
        c.use_z = spec["environment"] == "space"
    cam.parent = rig
    tgt = bpy.data.objects.new("CamTarget", None)
    sc.collection.objects.link(tgt)
    tgt.parent = rig
    h_center = (hero["height_m"] if hero is not None else 1.0) * 0.45
    if hero is not None:
        tgt.location = (0, 0, hero.location.z + h_center) if spec["environment"] != "space" else (0, 0, h_center)
    tc = cam.constraints.new("TRACK_TO")
    tc.target = tgt
    tc.track_axis = "TRACK_NEGATIVE_Z"
    tc.up_axis = "UP_Y"

    if hero is not None and "frame_size" in hero:
        S = max(S, hero["frame_size"])
        tgt.location.x = hero["frame_cx"]
    R = 1.55 * S + min(2.0, S * 0.8)
    H = S * 0.35 + min(1.4, S * 0.5)
    if hero is not None and hero.get("kind") in ("vehicle", "boat"):
        R *= 0.95          # vertical frames: get closer and lower so the vehicles fill the frame
        H = S * 0.3 + 1.6
    base_z = hero.location.z if hero is not None else 0

    cx = tgt.location.x

    def pos(angle_deg, r, h):
        a = math.radians(angle_deg)
        return (cx + math.cos(a) * r, math.sin(a) * r, base_z + h)

    moves = {
        "flyover":  (pos(-55, R * 2.3, S * 1.4 + 14), pos(-100, R * 1.15, H)),
        "orbit":    (pos(-135, R, H), pos(-45, R, H * 1.1)),
        "tracking": (pos(-78, R * 1.05, S * 0.22 + 1.0), pos(-102, R * 1.0, S * 0.22 + 1.2)),
        "push_in":  (pos(-70, R * 1.6, H * 1.2), pos(-75, R * 0.75, H * 0.8)),
        "pull_out": (pos(-95, R * 0.85, H), pos(-110, R * 2.5, S + 10)),
        "crane":    (pos(-90, R * 1.3, 1.0), pos(-90, R * 1.3, S * 1.2 + 8)),
        "pan":      (pos(-90, R * 1.2, H), pos(-90, R * 1.2, H)),
    }
    a, b = moves.get(move, moves["orbit"])
    if move == "orbit":
        for i in range(5):     # sample the arc so the orbit stays circular
            t = i / 4
            key(cam, 1 + round(t * (F - 1)), location=pos(-135 + 90 * t, R, H * (1 + 0.1 * t)))
    else:
        key(cam, 1, location=a)
        key(cam, F, location=b)
    if move == "pan":
        key(tgt, 1, location=(cx - S * 0.4, 0, tgt.location.z))
        key(tgt, F, location=(cx + S * 0.4, 0, tgt.location.z))
    if spec.get("mood") == "tense":            # handheld shake on the aim point
        rng = random.Random(3)
        base = tgt.location.copy()
        amp = S * 0.012 + 0.03
        for f in range(1, F + 1, 3):
            key(tgt, f, location=(base.x + rng.uniform(-amp, amp), base.y + rng.uniform(-amp, amp), base.z + rng.uniform(-amp, amp)))
    return cam


# --------------------------------------------------------------------------- main
def main(spec_path):
    spec = json.load(open(spec_path))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_render(spec)
    setup_world(spec)
    hero, S, placed = layout(spec)
    setup_ground(spec, S)
    scatter_dressing(spec, S)
    setup_lights(spec, S)
    setup_camera(spec, hero, S)
    bpy.context.scene.frame_set(1)
    log(f"scene built: {len(bpy.data.objects)} objects, frames 1-{bpy.context.scene.frame_end}")

    os.makedirs(os.path.dirname(spec["out_blend"]), exist_ok=True)
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        log("pack_all failed:", e)
    bpy.ops.wm.save_as_mainfile(filepath=spec["out_blend"], compress=True)
    log("saved", spec["out_blend"])
    if spec.get("out_glb"):
        try:
            bpy.ops.export_scene.gltf(filepath=spec["out_glb"], export_format="GLB", export_apply=True,
                                      export_cameras=True, export_lights=False, export_animations=True)
            log("exported", spec["out_glb"])
        except Exception as e:
            log("glb export failed:", e)

    sc = bpy.context.scene
    if spec.get("still"):
        sc.frame_set(int(spec.get("still_frame") or (sc.frame_end // 2)))
        sc.render.filepath = spec["still"]
        bpy.ops.render.render(write_still=True)
        log("still", spec["still"])
    if spec.get("render", True):
        os.makedirs(spec["frames_dir"], exist_ok=True)
        sc.render.filepath = os.path.join(spec["frames_dir"], "f_")
        bpy.ops.render.render(animation=True)
        log("render done")
    print("WORKER_OK", flush=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    main(args[0])
