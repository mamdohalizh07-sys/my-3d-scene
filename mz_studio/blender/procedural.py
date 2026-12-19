"""Procedural fallback models (stylized low-poly), built with bpy.

Every builder creates objects at the origin, base on z=0, facing +X, and
returns the list of created objects. Sizes are roughly real-world metres;
the scene builder rescales to the concept size anyway.
"""
import math
import random

import bpy
from mathutils import Vector


def mat(name, color, rough=0.5, metal=0.0, emit=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def _add(obj, material, bevel=0.0, smooth=False):
    if material:
        obj.data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def box(size, loc, material, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, material, bevel)


def cyl(r, depth, loc, material, rot=(0, 0, 0), verts=24, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot, vertices=verts)
    return _add(bpy.context.active_object, material, smooth=verts > 12)


def sphere(r, loc, material, scale=(1, 1, 1), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _add(o, material, smooth=True)


def rand_color(seed, sat=0.7, val=0.8):
    import colorsys
    h = random.Random(seed).random()
    return colorsys.hsv_to_rgb(h, sat, val)


# --------------------------------------------------------------------------- builders
def wheels(xs, y, r, w, dark):
    out = []
    for x in xs:
        for s in (-1, 1):
            out.append(cyl(r, w, (x, s * y, r), dark, rot=(math.pi / 2, 0, 0)))
    return out


def car(seed=1):
    body = mat(f"car_paint_{seed}", rand_color(seed, 0.8, 0.7), 0.25, 0.6)
    glass = mat("glass_dark", (0.05, 0.07, 0.1), 0.05, 0.2)
    dark = mat("tyre", (0.02, 0.02, 0.02), 0.8)
    light = mat("headlight", (1, 0.95, 0.8), 0.2, 0, emit=3)
    o = [box((4.2, 1.8, 0.7), (0, 0, 0.65), body, 0.12),
         box((2.2, 1.6, 0.6), (-0.2, 0, 1.25), glass, 0.15),
         box((0.05, 0.4, 0.15), (2.1, 0.6, 0.75), light), box((0.05, 0.4, 0.15), (2.1, -0.6, 0.75), light)]
    return o + wheels((1.35, -1.35), 0.85, 0.36, 0.28, dark)


def truck(seed=2):
    cab = mat(f"truck_cab_{seed}", rand_color(seed, 0.7, 0.8), 0.3, 0.4)
    cargo = mat("truck_cargo", (0.85, 0.85, 0.82), 0.6)
    dark = mat("tyre", (0.02, 0.02, 0.02), 0.8)
    glass = mat("glass_dark", (0.05, 0.07, 0.1), 0.05, 0.2)
    o = [box((1.8, 2.3, 2.2), (2.9, 0, 1.6), cab, 0.1), box((0.1, 2.0, 0.9), (3.8, 0, 2.1), glass),
         box((5.5, 2.4, 2.6), (-0.9, 0, 1.9), cargo, 0.05), box((7.5, 1.0, 0.3), (0, 0, 0.6), dark)]
    return o + wheels((2.9, -0.2, -2.6), 1.0, 0.5, 0.4, dark)


def bus(seed=3):
    b = mat(f"bus_{seed}", rand_color(seed, 0.8, 0.85), 0.35, 0.2)
    glass = mat("glass_dark", (0.05, 0.07, 0.1), 0.05, 0.2)
    dark = mat("tyre", (0.02, 0.02, 0.02), 0.8)
    o = [box((11, 2.5, 2.8), (0, 0, 1.9), b, 0.15), box((10.2, 2.55, 0.9), (0, 0, 2.4), glass)]
    return o + wheels((3.8, -3.8), 1.1, 0.5, 0.4, dark)


def ship(seed=4):
    hull = mat("ship_hull", (0.6, 0.1, 0.1), 0.5, 0.2)
    deck = mat("ship_deck", (0.15, 0.2, 0.3), 0.6)
    white = mat("ship_white", (0.92, 0.92, 0.9), 0.4)
    o = [box((40, 8, 5), (0, 0, 2.5), hull, 0.6), box((38, 7.6, 0.5), (0, 0, 5.2), deck),
         box((7, 7, 7), (-14, 0, 8.8), white, 0.3), cyl(1, 5, (-15, 0, 14.5), hull)]
    for i in range(4):
        o.append(box((5, 2.4, 2.4), (-4 + i * 5.5, -2, 6.6), mat(f"cont_{i}", rand_color(i + 10, 0.7, 0.7), 0.6)))
        o.append(box((5, 2.4, 2.4), (-4 + i * 5.5, 1.5, 6.6), mat(f"cont_{i+4}", rand_color(i + 20, 0.7, 0.7), 0.6)))
    return o


def plane(seed=5):
    white = mat("plane_white", (0.93, 0.94, 0.96), 0.3, 0.3)
    accent = mat("plane_accent", (0.1, 0.3, 0.7), 0.3, 0.3)
    o = [cyl(1.8, 30, (0, 0, 3), white, rot=(0, math.pi / 2, 0)),
         cyl(1.8, 4, (16.5, 0, 3), white, rot=(0, math.pi / 2, 0), r2=0.3),
         box((6, 30, 0.4), (0, 0, 2.6), white, 0.1),
         box((3, 10, 0.3), (-13, 0, 3.6), white), box((3.5, 0.3, 6), (-13.5, 0, 6), accent, 0.1)]
    o += [cyl(0.9, 3, (1, s * 6, 1.6), accent, rot=(0, math.pi / 2, 0)) for s in (-1, 1)]
    return o


def rocket(seed=6):
    white = mat("rocket_white", (0.95, 0.95, 0.95), 0.3, 0.2)
    red = mat("rocket_red", (0.8, 0.1, 0.05), 0.4)
    flame = mat("flame", (1, 0.5, 0.1), 0.5, 0, emit=8)
    o = [cyl(1.5, 14, (0, 0, 9), white), cyl(1.5, 4, (0, 0, 18), red, r2=0.0), cyl(1.0, 3, (0, 0, 0.5), flame, r2=0.1)]
    for a in range(4):
        ang = a * math.pi / 2
        o.append(box((0.2, 2.5, 3), (math.cos(ang) * 1.9, math.sin(ang) * 1.9, 3.5), red, rot=(0, 0, ang + math.pi / 2)))
    return o


def building(seed=7):
    r = random.Random(seed)
    w, d, h = r.uniform(10, 16), r.uniform(10, 16), r.uniform(25, 45)
    wall = mat(f"bld_{seed}", (r.uniform(0.5, 0.8),) * 3, 0.7)
    glass = mat("bld_glass", (0.2, 0.35, 0.5), 0.05, 0.8)
    o = [box((w, d, h), (0, 0, h / 2), wall, 0.2)]
    floors = int(h / 3.5)
    for i in range(1, floors):
        o.append(box((w + 0.1, d + 0.1, 1.6), (0, 0, i * 3.5), glass))
    return o


def house(seed=8):
    wall = mat("house_wall", (0.9, 0.82, 0.68), 0.8)
    roof = mat("house_roof", (0.55, 0.18, 0.12), 0.7)
    door = mat("house_door", (0.35, 0.2, 0.1), 0.6)
    o = [box((8, 6, 4), (0, 0, 2), wall, 0.05), box((1.2, 0.1, 2.2), (0, -3.02, 1.1), door)]
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=6.2, depth=3, location=(0, 0, 5.5), rotation=(0, 0, math.pi / 4))
    roof_o = bpy.context.active_object
    roof_o.scale = (1.35, 1.0, 1)
    o.append(_add(roof_o, roof))
    return o


def crane(seed=9):
    y = mat("crane_yellow", (0.95, 0.7, 0.05), 0.5, 0.3)
    o = [box((1.5, 1.5, 30), (0, 0, 15), y), box((28, 1.2, 1.2), (8, 0, 30.5), y), box((3, 3, 2), (-5, 0, 29.5), mat("concrete", (0.6, 0.6, 0.58), 0.9)),
         cyl(0.05, 12, (20, 0, 24), mat("cable", (0.1, 0.1, 0.1), 0.5), verts=6)]
    return o


def bridge(seed=10):
    c = mat("concrete", (0.6, 0.6, 0.58), 0.9)
    o = [box((60, 8, 1.2), (0, 0, 10), c, 0.1)]
    for x in (-24, -8, 8, 24):
        o.append(box((2, 6, 10), (x, 0, 5), c))
    return o


def mosque(seed=11):
    wall = mat("mosque_wall", (0.95, 0.92, 0.85), 0.7)
    dome = mat("mosque_dome", (0.85, 0.65, 0.2), 0.3, 0.8)
    o = [box((16, 16, 8), (0, 0, 4), wall, 0.1), cyl(5, 2, (0, 0, 9), wall), sphere(5, (0, 0, 10), dome, scale=(1, 1, 1.15))]
    for sx in (-1, 1):
        o += [cyl(0.9, 20, (sx * 10, 9, 10), wall, verts=8), cyl(1.1, 2.5, (sx * 10, 9, 21), dome, verts=8, r2=0.0)]
    return o


def pyramid(seed=12):
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=28, depth=40, location=(0, 0, 20), rotation=(0, 0, math.pi / 4))
    return [_add(bpy.context.active_object, mat("sandstone", (0.82, 0.68, 0.45), 0.9))]


def castle(seed=13):
    s = mat("castle_stone", (0.55, 0.52, 0.48), 0.9)
    roof = mat("castle_roof", (0.2, 0.25, 0.5), 0.6)
    o = [box((20, 20, 10), (0, 0, 5), s)]
    for x in (-10, 10):
        for y in (-10, 10):
            o += [cyl(3, 16, (x, y, 8), s, verts=12), cyl(3.5, 6, (x, y, 19), roof, verts=12, r2=0)]
    return o


def lighthouse(seed=14):
    w = mat("lh_white", (0.95, 0.95, 0.95), 0.5)
    r = mat("lh_red", (0.8, 0.1, 0.1), 0.5)
    o = [cyl(2.5, 16, (0, 0, 8), w, r2=1.6), cyl(2.0, 1.5, (0, 0, 9), r), cyl(2.3, 1.5, (0, 0, 4), r),
         cyl(1.6, 2.5, (0, 0, 17.2), mat("lh_light", (1, 0.9, 0.6), 0.1, emit=10)), cyl(1.9, 1.6, (0, 0, 19), r, r2=0)]
    return o


def streetlight(seed=15):
    m = mat("pole", (0.2, 0.2, 0.22), 0.4, 0.8)
    return [cyl(0.12, 6, (0, 0, 3), m, verts=8), box((1.6, 0.2, 0.15), (0.7, 0, 6), m),
            box((0.6, 0.35, 0.12), (1.3, 0, 5.9), mat("lamp_glow", (1, 0.85, 0.6), 0.2, emit=12))]


def tent(seed=16):
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=2.6, depth=2.6, location=(0, 0, 1.3), rotation=(0, 0, math.pi / 4))
    return [_add(bpy.context.active_object, mat("tent_fabric", (0.45, 0.25, 0.12), 0.9))]


def person(seed=17):
    skin = mat("skin", (0.75, 0.55, 0.4), 0.6)
    shirt = mat(f"shirt_{seed}", rand_color(seed, 0.6, 0.7), 0.7)
    pants = mat("pants", (0.12, 0.14, 0.2), 0.8)
    o = [cyl(0.11, 0.85, (0, s * 0.12, 0.43), pants, verts=10) for s in (-1, 1)]
    o += [box((0.32, 0.45, 0.65), (0, 0, 1.18), shirt, 0.08), sphere(0.14, (0, 0, 1.68), skin)]
    o += [cyl(0.06, 0.65, (0, s * 0.3, 1.15), shirt, verts=8) for s in (-1, 1)]
    return o


def robot(seed=18):
    m = mat("robot_metal", (0.7, 0.72, 0.75), 0.25, 0.9)
    eye = mat("robot_eye", (0.1, 0.8, 1.0), 0.2, emit=6)
    o = [box((0.6, 0.9, 1.0), (0, 0, 1.3), m, 0.1), box((0.5, 0.55, 0.45), (0, 0, 2.05), m, 0.08),
         box((0.05, 0.35, 0.08), (0.26, 0, 2.1), eye)]
    o += [box((0.22, 0.22, 0.85), (0, s * 0.25, 0.42), m, 0.05) for s in (-1, 1)]
    o += [box((0.18, 0.18, 0.8), (0, s * 0.58, 1.3), m, 0.05) for s in (-1, 1)]
    return o


def animal(seed=19):
    fur = mat(f"fur_{seed}", (0.55, 0.38, 0.22), 0.9)
    o = [sphere(0.5, (0, 0, 1.0), fur, scale=(1.6, 0.8, 0.8)), sphere(0.28, (0.95, 0, 1.4), fur, scale=(1.3, 0.9, 0.9))]
    o += [cyl(0.09, 0.8, (x, y, 0.4), fur, verts=8) for x in (-0.5, 0.5) for y in (-0.22, 0.22)]
    return o


def bird(seed=20):
    m = mat("bird", (0.35, 0.28, 0.2), 0.8)
    return [sphere(0.18, (0, 0, 0.3), m, scale=(1.8, 1, 1)), box((0.25, 1.2, 0.03), (0, 0, 0.35), m), sphere(0.09, (0.3, 0, 0.42), m)]


def fish(seed=21):
    m = mat("fish", (0.3, 0.45, 0.6), 0.3, 0.3)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.6, depth=0.8, location=(-1.6, 0, 0.6), rotation=(0, math.pi / 2, 0))
    return [sphere(0.6, (0, 0, 0.6), m, scale=(2.2, 0.6, 0.9)), _add(bpy.context.active_object, m)]


def tree(seed=22):
    r = random.Random(seed)
    trunk = mat("bark", (0.3, 0.2, 0.12), 0.9)
    leaf = mat(f"leaves_{seed % 3}", (0.15 + 0.05 * (seed % 3), 0.45, 0.12), 0.8)
    o = [cyl(0.3, 4, (0, 0, 2), trunk, verts=8, r2=0.2)]
    for i in range(3):
        o.append(sphere(r.uniform(1.6, 2.2), (r.uniform(-0.6, 0.6), r.uniform(-0.6, 0.6), 4.5 + i * 1.1), leaf, seg=10))
    return o


def palm(seed=23):
    trunk = mat("palm_trunk", (0.38, 0.27, 0.16), 0.95)
    leaf = mat("palm_leaf", (0.12, 0.38, 0.1), 0.65)
    o = []
    for i in range(10):                      # segmented, slightly curved trunk
        t = i / 10
        o.append(cyl(0.34 - 0.12 * t, 0.85, (0.6 * t * t, 0, 0.4 + i * 0.8), trunk, verts=10, r2=0.3 - 0.12 * t))
    top = Vector((0.6, 0, 8.2))
    r = random.Random(seed)
    for i in range(11):                      # drooping fronds built from 3 tapered segments
        a = i * 2 * math.pi / 11 + r.uniform(-0.15, 0.15)
        p = top.copy()
        for k, (ln, pitch) in enumerate(((1.4, 0.25), (1.3, -0.25), (1.2, -0.75))):
            d = Vector((math.cos(a) * math.cos(pitch), math.sin(a) * math.cos(pitch), math.sin(pitch)))
            mid = p + d * ln / 2
            seg = box((ln, 0.7 - 0.18 * k, 0.04), mid, leaf, rot=(0, -pitch, a))
            o.append(seg)
            p = p + d * ln
    o.append(sphere(0.35, top, mat("dates", (0.45, 0.2, 0.05), 0.6), seg=8))
    return o


def rock(seed=24):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.2, location=(0, 0, 0.8))
    o = bpy.context.active_object
    r = random.Random(seed)
    for v in o.data.vertices:
        v.co *= r.uniform(0.75, 1.15)
    o.scale = (1.3, 1.0, 0.7)
    bpy.ops.object.transform_apply(scale=True)
    return [_add(o, mat("rock", (0.42, 0.4, 0.37), 0.95))]


def plant(seed=25):
    pot = mat("pot", (0.6, 0.3, 0.2), 0.8)
    leaf = mat("plant_leaf", (0.15, 0.5, 0.15), 0.7)
    return [cyl(0.25, 0.4, (0, 0, 0.2), pot, r2=0.18), sphere(0.4, (0, 0, 0.75), leaf, seg=10)]


def mountain(seed=26):
    bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=40, depth=45, location=(0, 0, 22.5))
    o = bpy.context.active_object
    r = random.Random(seed)
    for v in o.data.vertices:
        if v.co.z < 20:
            v.co.x *= r.uniform(0.8, 1.2)
            v.co.y *= r.uniform(0.8, 1.2)
    return [_add(o, mat("mountain", (0.4, 0.36, 0.32), 0.95))]


def planet(seed=27):
    return [sphere(3, (0, 0, 3), mat(f"planet_{seed}", rand_color(seed, 0.5, 0.7), 0.7), seg=48)]


def table(seed=28):
    w = mat("wood", (0.45, 0.28, 0.15), 0.6)
    o = [box((1.6, 0.9, 0.06), (0, 0, 0.75), w, 0.01)]
    o += [box((0.06, 0.06, 0.72), (x, y, 0.36), w) for x in (-0.72, 0.72) for y in (-0.38, 0.38)]
    return o


def chair(seed=29):
    w = mat("wood", (0.45, 0.28, 0.15), 0.6)
    o = [box((0.5, 0.5, 0.05), (0, 0, 0.45), w), box((0.05, 0.5, 0.5), (-0.23, 0, 0.72), w)]
    o += [box((0.05, 0.05, 0.45), (x, y, 0.22), w) for x in (-0.22, 0.22) for y in (-0.22, 0.22)]
    return o


def laptop(seed=30):
    m = mat("alu", (0.75, 0.76, 0.78), 0.3, 0.9)
    scr = mat("screen", (0.2, 0.5, 0.9), 0.1, emit=2)
    return [box((0.34, 0.24, 0.015), (0, 0, 0.008), m, 0.003), box((0.015, 0.24, 0.22), (-0.17, 0, 0.11), m, 0.003),
            box((0.002, 0.22, 0.19), (-0.161, 0, 0.115), scr)]


def phone(seed=31):
    return [box((0.075, 0.01, 0.16), (0, 0, 0.08), mat("phone_body", (0.05, 0.05, 0.06), 0.2, 0.5), 0.006),
            box((0.068, 0.002, 0.15), (0, -0.0055, 0.08), mat("screen", (0.2, 0.5, 0.9), 0.1, emit=2))]


def book(seed=32):
    return [box((0.22, 0.05, 0.3), (0, 0, 0.15), mat(f"book_{seed}", rand_color(seed, 0.6, 0.6), 0.7), 0.005),
            box((0.21, 0.045, 0.29), (0.006, 0, 0.15), mat("paper", (0.95, 0.93, 0.88), 0.9))]


def box_(seed=33):
    return [box((1.2, 1.2, 1.2), (0, 0, 0.6), mat("crate_wood", (0.6, 0.42, 0.22), 0.8), 0.03)]


def barrel(seed=34):
    return [cyl(0.4, 1.0, (0, 0, 0.5), mat("barrel", (0.15, 0.3, 0.6), 0.4, 0.6), verts=20)]


def ball(seed=35):
    return [sphere(0.2, (0, 0, 0.2), mat("ball", (0.95, 0.95, 0.95), 0.4))]


def clock(seed=36):
    return [cyl(0.25, 0.05, (0, 0, 0.25), mat("clock_face", (0.95, 0.95, 0.9), 0.4), rot=(0, math.pi / 2, 0), verts=32),
            box((0.01, 0.02, 0.18), (0.03, 0, 0.32), mat("clock_hand", (0.05, 0.05, 0.05), 0.5))]


def cup(seed=37):
    return [cyl(0.05, 0.1, (0, 0, 0.05), mat("ceramic", (0.95, 0.95, 0.95), 0.2), r2=0.06)]


def bench(seed=38):
    w = mat("wood", (0.45, 0.28, 0.15), 0.6)
    m = mat("pole", (0.2, 0.2, 0.22), 0.4, 0.8)
    return [box((2, 0.5, 0.06), (0, 0, 0.45), w), box((2, 0.06, 0.4), (0, 0.24, 0.75), w),
            box((0.06, 0.5, 0.45), (-0.9, 0, 0.22), m), box((0.06, 0.5, 0.45), (0.9, 0, 0.22), m)]


def generic(seed=39):
    m = mat(f"generic_{seed}", rand_color(seed, 0.6, 0.8), 0.35, 0.3)
    return [box((1, 1, 0.2), (0, 0, 0.1), mat("pedestal", (0.2, 0.2, 0.22), 0.5)),
            sphere(0.45, (0, 0, 0.75), m, seg=32)]


BUILDERS = {k: v for k, v in globals().items() if callable(v) and v.__module__ == __name__
            and k not in ("mat", "box", "cyl", "sphere", "rand_color", "wheels", "_add")}
BUILDERS["box"] = box_


def build(name, seed=None, collection_name=None):
    fn = BUILDERS.get(name, generic)
    before = set(bpy.data.objects)
    fn(seed if seed is not None else abs(hash(name)) % 1000)
    objs = [o for o in bpy.data.objects if o not in before]
    # parent everything under an empty so it behaves like an imported model
    root = bpy.data.objects.new(f"{name}_root", None)
    bpy.context.scene.collection.objects.link(root)
    for o in objs:
        o.parent = root
    return root, objs
