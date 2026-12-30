"""Build one of the two coastal interiors in a fresh Blender background process."""

import argparse
import json
import random
import sys
from math import cos, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

if not bpy.app.background:
    raise RuntimeError("This scene builder runs only in background mode.")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("view", choices=("landscape", "portrait"))
parser.add_argument("--render", action="store_true", help="Also render the still as a 16-bit PNG")
parser.add_argument("--optix", action="store_true", help="Use an available OptiX GPU")
parser.add_argument("--quick", action="store_true", help="Save a smaller study in a separate file")
parser.add_argument("--materials", type=Path, help="Override the folder containing the image maps.")
parser.add_argument("--output", type=Path, help="Override the output folder.")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
studio = Path(__file__).resolve().parent
root = (args.output or studio / "output").resolve()
root.mkdir(parents=True, exist_ok=True)
materials = (args.materials or studio / "materials").resolve()
views = json.loads((studio / "views.json").read_text("utf-8"))
settings = views["shared"] | views[args.view]
portrait = args.view == "portrait"
name = "Morning-portrait" if portrait else "Morning"
if args.quick:
    settings.update(size=440 if portrait else 800, samples=20, noise=0.035)
    name += "-study"


def val(key, default):
    return type(default)(settings.get(key, default))


rng = random.Random(322)
rand = rng.uniform

bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
s.cycles.device = "CPU"
if args.optix:
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    if any(d.use for d in prefs.devices):
        s.cycles.device = "GPU"
s.cycles.samples = val("samples", 12)
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = val("noise", 0.025)
s.cycles.max_bounces = 12
s.cycles.transmission_bounces = 8
s.cycles.diffuse_bounces = 3
s.cycles.glossy_bounces = 3
s.cycles.transparent_max_bounces = 20
s.cycles.volume_bounces = 1
s.cycles.use_denoising = True
s.cycles.caustics_reflective = False
s.cycles.caustics_refractive = False
s.cycles.sample_clamp_indirect = 8
s.render.resolution_x = val("size", 896)
s.render.resolution_y = round(s.render.resolution_x * val("aspect", 9 / 16))
s.render.resolution_percentage = 100
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_depth = "16"
s.view_settings.view_transform = "AgX"
s.view_settings.look = val("look", "AgX - Medium High Contrast").replace("_", " ")
s.view_settings.exposure = val("ev", 0.0)

s.world = bpy.data.worlds.new("On the Mediterranean")


def create(name, data, parent=None, loc=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    s.collection.objects.link(obj)
    obj.location = loc
    if parent:
        obj.parent = parent
    return obj


def triangulated(label, vs, faces, mat=None, parent=None, loc=(0, 0, 0), smooth=False, uv=None):
    m = bpy.data.meshes.new(label)
    m.from_pydata(vs, [], faces)
    m.update()
    if uv:
        uvl = m.uv_layers.new(name="UVMap")
        for lp in m.loops:
            uvl.data[lp.index].uv = uv[lp.vertex_index]
    obj = create(label, m, parent, loc)
    if mat:
        m.materials.append(mat)
    if smooth:
        for p in m.polygons:
            p.use_smooth = True
    return obj


def soften(obj, radius):
    if radius:
        bevel = obj.modifiers.new("Softened edges", "BEVEL")
        bevel.width = radius
        bevel.segments = 3
        bevel.harden_normals = True
        bevel.use_clamp_overlap = True
        bevel.affect = "EDGES"
        bevel.angle_limit = 0.44
        bevel.limit_method = "ANGLE"
        mod = obj.modifiers.new("Hand-planed faces", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
    return obj


def box(label, loc, size, mat, parent=None, b=0.0009, axis=None, tile=1.0, flip=False):
    sx, sy, sz = size
    vs = [(a * sx * 0.5, b * sy * 0.5, c * sz * 0.5) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    obj = triangulated(label, vs, faces, mat, parent, loc)
    data = obj.data
    uvl = data.uv_layers.new(name="UVMap")
    axis = axis if axis != None else size.index(max(size))
    su, sv = rand(0, 1), rand(0, 1)
    for poly in data.polygons:
        normal = max(range(3), key=lambda i: abs(poly.normal[i]))
        d1, d2 = [k for k in range(3) if k != normal]
        if d2 == axis:
            d1, d2 = d2, d1
        if flip:
            d1, d2 = d2, d1
        for ix in poly.loop_indices:
            v = vs[data.loops[ix].vertex_index]
            uvl.data[ix].uv = (su + v[d1] / tile, sv + v[d2] / tile)
    return soften(obj, min(b, min(size) * 0.46))


def cylinder(label, loc, radius, length, mat, parent=None, rot=(0, 0, 0), bevel=0.0006, n=32):
    vs = [
        (radius * cos(2 * pi * i / n), radius * sin(2 * pi * i / n), z)
        for z in (-length * 0.5, length * 0.5)
        for i in range(n)
    ]
    fs = [tuple(range(n - 1, -1, -1)), tuple(range(n, n * 2))]
    fs.extend((i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n))
    obj = triangulated(label, vs, fs, mat, parent, loc)
    obj.rotation_euler = rot
    for face in list(obj.data.polygons)[2:]:
        face.use_smooth = True
    return soften(obj, bevel)


def curve(label, points, radius, mat, parent=None, weights=None):
    data = bpy.data.curves.new(label, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 8
    data.bevel_depth = radius
    data.bevel_resolution = 3
    line = data.splines.new("BEZIER")
    line.bezier_points.add(len(points) - 1)
    for i, point in enumerate(points):
        v = line.bezier_points[i]
        v.co = point
        v.handle_left_type = "AUTO"
        v.handle_right_type = "AUTO"
        if weights:
            v.radius = weights[i]
    obj = create(label, data, parent)
    data.materials.append(mat)
    return obj


def attach(n, out, index=0):
    sck = n.inputs[index]
    if isinstance(out, bpy.types.NodeSocket):
        return n.id_data.links.new(out, sck)
    if sck.type == "RGBA" and len(out) == 3:
        out = (*out, 1.0)
    sck.default_value = out


class Graph:
    def __init__(self, name, world=False):
        self.m = s.world if world else bpy.data.materials.new(name)

        self.m.node_tree.nodes.clear()
        self.out = self.n("ShaderNodeOutputWorld" if world else "ShaderNodeOutputMaterial")

    def n(self, t, inputs=None):
        node = self.m.node_tree.nodes.new(t)
        for key, x in (inputs or {}).items():
            attach(node, x, key)
        return node

    def mix(self, a, b, f, mode="MIX"):
        mix = self.n("ShaderNodeMixRGB", {0: f, 1: a, 2: b})
        mix.blend_type = mode
        return mix.outputs[0]

    def math(self, op, a, b):
        n = self.n("ShaderNodeMath", {0: a, 1: b})
        n.operation = op
        return n.outputs[0]

    def noise(self, scale, detail=5.0, rough=0.58, coords=None):
        v = self.n("ShaderNodeTexNoise", {"Scale": scale, "Detail": detail, "Roughness": rough})
        attach(v, coords or self.n("ShaderNodeTexCoord").outputs["Object"], "Vector")
        return v.outputs[0]

    def ramp(self, value, start, lo, end, hi):
        n = self.n("ShaderNodeValToRGB", {0: value})
        a, b = n.color_ramp.elements
        a.position = start
        b.position = end
        a.color = (*lo, 1.0)
        b.color = (*hi, 1.0)
        return n.outputs[0]

    def tex(self, name, kind="Diffuse", uv=None):
        filename = next(materials.glob(name + "_" + kind + "_*.*"))
        node = self.n("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(filename), check_existing=True)
        if kind != "Diffuse":
            node.image.colorspace_settings.name = "Non-Color"
        if uv:
            attach(node, uv, 0)
        return node.outputs[0]

    def normal(self, key, weight):
        return self.n("ShaderNodeNormalMap", {"Color": self.tex(key, "nor_gl"), "Strength": weight}).outputs[0]

    def surface(self, c, rough=0.68, bump=None, metal=0.0):
        p = self.n("ShaderNodeBsdfPrincipled", {"Base Color": c, "Roughness": rough, "Metallic": metal})
        if bump:
            attach(p, bump, "Normal")
        attach(self.out, p.outputs[0], 0)
        return self.m

    def finish(self, out):
        attach(self.out, out, 0)
        return self.m


def basic(label, c, r=0.68, m=0.0):
    return Graph(label).surface(c, r, None, m)


# A thin layer of warm paint exposing a darker timber below it.
def oldPaint(label, cream, loss):
    m = Graph(label)
    src = "wood_peeling_paint_weathered"
    streak = m.tex(src)
    mask = m.tex(src, "Mask")
    grain = m.tex("wood_table_worn")
    w = m.noise(7.0, 6.0, 0.76)
    wear = m.ramp(w, 0.39, (0.04,) * 3, 0.71, (loss,) * 3)
    bare = m.mix((1.0, 1.0, 1.0), mask, wear)
    paint = m.mix(cream, streak, 0.145, "MULTIPLY")
    paint = m.mix(paint, m.noise(86.0, 3.0), 0.11, "MULTIPLY")
    base = m.mix(grain, paint, bare)
    normal = m.normal(src, 0.56)
    normal = m.n(
        "ShaderNodeBump", {"Normal": normal, "Height": bare, "Distance": 0.00065, "Strength": 0.7}
    ).outputs[0]
    rough = m.mix((0.54,) * 3, m.tex(src, "Rough"), 0.63)
    return m.surface(base, rough, normal)


def timber(label, key, tint, k, normal):
    m = Graph(label)
    base = m.mix(m.tex(key), tint, k, "MULTIPLY")
    return m.surface(base, m.tex(key, "Rough"), m.normal(key, normal))


def glassmat():
    m = Graph("Clear drawn glass")
    fog = m.noise(73.0, 8.0, 0.75)
    xy = m.n("ShaderNodeSeparateXYZ", {0: m.n("ShaderNodeTexCoord").outputs["Generated"]})
    x = m.math("SUBTRACT", xy.outputs[0], 0.5)
    z = m.math("SUBTRACT", xy.outputs[2], 0.5)
    edge = m.math("MAXIMUM", m.math("MULTIPLY", x, x), m.math("MULTIPLY", z, z))
    salt = m.ramp(edge, 0.142, (0.0,) * 3, 0.247, (1.0,) * 3)
    smear = m.ramp(m.noise(19.0, 8.0, 0.82), 0.32, (0.0,) * 3, 0.69, (0.44,) * 3)
    crust = m.math("MULTIPLY", m.math("MULTIPLY", salt, smear), val("salt", 1.0))
    mask = m.ramp(fog, 0.41, (0.0, 0.0, 0.0), 0.735, (0.23, 0.23, 0.23))
    mask = m.math("ADD", mask, crust)
    rough = m.math("ADD", 0.004, m.math("MULTIPLY", mask, 0.189))
    grain = m.noise(839.0, 4.0, 0.717)
    motes = m.ramp(grain, 0.65, (0.0, 0.0, 0.0), 0.74, (0.55, 0.55, 0.55))
    wave = m.n("ShaderNodeBump", {"Height": m.noise(8.0, 2.5, 0.45), "Distance": 0.004, "Strength": 0.64})
    pane = m.n(
        "ShaderNodeBsdfGlass",
        {"Color": (0.998, 1.0, 0.999), "IOR": 1.478, "Roughness": rough, "Normal": wave.outputs[0]},
    )
    trans = m.n("ShaderNodeBsdfTransparent", {"Color": (0.98, 0.98, 0.98)})
    dust = m.n("ShaderNodeBsdfDiffuse", {"Color": (0.55, 0.47, 0.35)})
    mix = m.n("ShaderNodeMixShader", {0: m.math("ADD", motes, mask), 1: pane.outputs[0], 2: dust.outputs[0]})
    shadow = m.n("ShaderNodeLightPath").outputs["Is Shadow Ray"]
    return m.finish(m.n("ShaderNodeMixShader", {0: shadow, 1: mix.outputs[0], 2: trans.outputs[0]}).outputs[0])


def voile():
    m = Graph("Ivory sheer")
    weave = m.tex("rough_linen")
    tint = m.mix((0.91, 0.853, 0.73), weave, 0.38, "MULTIPLY")
    norm = m.normal("rough_linen", 0.28)
    silk = m.n("ShaderNodeBsdfTranslucent", {"Color": tint, "Normal": norm})
    diffuse = m.n("ShaderNodeBsdfDiffuse", {"Color": tint, "Normal": norm})
    body = m.n("ShaderNodeMixShader", {0: 0.74, 1: diffuse.outputs[0], 2: silk.outputs[0]})
    holes = m.n("ShaderNodeBsdfTransparent", {"Color": (0.985, 0.985, 0.98)})
    fres = m.n("ShaderNodeLayerWeight").outputs["Facing"]
    thin = m.mix((val("air", 0.54),) * 3, (0.16,) * 3, fres)
    air = m.math("MULTIPLY", thin, m.ramp(m.noise(650.0, 1.8, 0.6), 0.22, (0.6,) * 3, 0.79, (1.4,) * 3))
    return m.finish(m.n("ShaderNodeMixShader", {0: air, 1: body.outputs[0], 2: holes.outputs[0]}).outputs[0])


cream = oldPaint("Ivory distemper", (0.73, 0.66, 0.532), 0.68)
putty = oldPaint("Linseed putty", (0.55, 0.483, 0.367), 0.27)
rail = oldPaint("Base of frame", (0.62, 0.545, 0.409), 0.85)
wood = timber("Hardwood sill", "rough_wood", (0.73, 0.56, 0.416), 0.84, 0.78)
wall = timber("Lime plaster", "grey_plaster_02", (0.55, 0.59, 0.52), 0.79, 0.29)
dark = basic("Room in shadow", (0.067, 0.057, 0.048))
joints = basic("Board joints", (0.019, 0.012, 0.009))
linen = voile()
glass = glassmat()
p = Graph("Burnished steel")
t = p.noise(63.0)
base = p.ramp(t, 0.30, (0.019, 0.015, 0.01), 0.68, (0.22, 0.126, 0.058))
basicsteel = p.mix(base, p.tex("rusty_metal_04"), 0.21, "MULTIPLY")
metal = p.surface(basicsteel, 0.46, p.normal("rusty_metal_04", 0.3), 0.65)
screw = basic("Screw head", (0.118, 0.087, 0.050), 0.34, 0.81)

# Axes: x follows the facade, +y points outside, z is height from the floor.
w, h, z0 = 1.38, 1.935, 0.806
z1 = z0 + h
zmid = z0 + h / 2
yd = 0.195
box("Left of window", (-2.65, 0.132, 1.7), (5.30, 0.264, 4.0), wall, b=0.006, tile=2.3)
box("Right of window", (w + 2.2, 0.132, 1.7), (4.4, 0.264, 4.0), wall, b=0.006, tile=2.3)
box("Over window", (w * 0.5, 0.132, z1 + 0.5), (w, 0.264, 1.0), wall, b=0.004, tile=2.0)
box("Under window", (w * 0.5, 0.132, z0 * 0.5 - 0.012), (w, 0.264, z0 - 0.023), wall, b=0.002, tile=1.4)
for label, loc, size in (
    ("ceiling", (-0.1, -2.82, 3.11), (9.8, 6.0, 0.14)),
    ("floor", (-0.1, -2.8, -0.07), (9.8, 6.0, 0.14)),
    ("side wall", (-4, -2.8, 1.54), (0.18, 6.0, 3.3)),
    ("side wall", (3.25, -2.8, 1.54), (0.18, 6.0, 3.3)),
    ("rear wall", (0.0, -5.0, 1.54), (10.0, 0.15, 3.6)),
):
    if label == "floor" and portrait:
        flooring = timber("Oiled floor", "rough_wood", (0.228, 0.156, 0.107), 0.98, 0.45)
        box(label, (-0.1, -2.8, -0.095), size, dark)
        # Keep the same RNG sequence for the sash hardware between both cameras.
        state = rng.getstate()
        for i in range(-21, 19):
            y = 0.0
            while y > -5.0:
                length = rand(0.65, 2.31)
                box(
                    "Quarter sawn plank",
                    (i * 0.189 + 0.04, y - length * 0.5, -0.0122 + rand(-0.0002, 0.0002)),
                    (0.188, length - 0.0017, 0.025),
                    flooring,
                    b=0.00062,
                    tile=1.46,
                )
                y -= length
        rng.setstate(state)
    else:
        box(label, loc, size, dark)
# The lip is proud of the wall, with a thin projecting return and an apron.
box("Oak sill", (w / 2, -0.059, z0 - 0.034), (w + 0.175, 0.61, 0.066), wood, b=0.006, flip=True, tile=1.42)
box("Sill bullnose", (w / 2, -0.358, z0 - 0.026), (w + 0.179, 0.036, 0.047), wood, b=0.01, flip=True, tile=1.23)
box("Drip groove", (w / 2, -0.35, z0 - 0.057), (w + 0.162, 0.029, 0.014), wood, b=0.005, flip=True, tile=0.86)
box("Inner apron", (w / 2, -0.022, z0 - 0.109), (w + 0.082, 0.048, 0.107), rail, b=0.004)
box("Apron bead", (w / 2, -0.043, z0 - 0.156), (w + 0.086, 0.021, 0.023), rail, b=0.005)
for side in (0, 1):
    x = side * w
    mul = 1.0 - 2.0 * side
    box("Jamb", (x + mul * 0.026, yd, zmid), (0.054, 0.118, h), cream, b=0.003)
    box("Jamb stop", (x + mul * 0.023, 0.109, zmid), (0.048, 0.064, h), rail, b=0.002)
    box("Facing", (x, 0.024, zmid), (0.114, 0.086, h), cream, b=0.005)
    box("Ovolo", (x + mul * 0.037, -0.018, zmid), (0.022, 0.024, h), cream, b=0.007)
box("Lower stop", (w / 2, yd, z0 + 0.025), (w - 0.104, 0.11, 0.05), rail, b=0.0018)
box("Lower weather rail", (w / 2, yd - 0.066, z0 + 0.029), (w - 0.09, 0.034, 0.032), rail, b=0.006)
box("Lower quarter bead", (w / 2, yd - 0.084, z0 + 0.015), (w - 0.087, 0.024, 0.014), cream, b=0.004)
box("Outer bead", (w / 2, yd + 0.054, z0 + 0.055), (w - 0.104, 0.02, 0.05), cream, b=0.002)
box("Lintel", (w / 2, yd, z1 - 0.026), (w, 0.11, 0.055), cream, b=0.003)


def pane(id, x, y, z, width, height, parent):
    box(id + " clear glass", (x, y + 0.003, z), (width, 0.003, height), glass, parent, b=0.00015)
    for d in [-1.0, 1.0]:
        for offset, depth, thick, mat in [
            (-0.011, 0.022, 0.021, cream),
            (-0.003, 0.012, 0.029, putty),
            (0.012, 0.017, 0.019, rail),
        ]:
            box(
                "Upright glazing bead",
                (x + d * (width / 2 - 0.004), y + offset, z),
                (thick, depth, height - 0.003),
                mat,
                parent,
                b=0.003,
                tile=0.91,
            )
            box(
                "Cross glazing bead",
                (x, y + offset, z + d * (height / 2 - 0.004)),
                (width + 0.004, depth, thick),
                mat,
                parent,
                b=0.0027,
                tile=0.87,
            )


def fixture(sash, x, y, z, sign):
    box("Casement latch plate", (x, y, z), (0.035, 0.011, 0.155), metal, sash, 0.004)
    for d in [-1, 1]:
        cylinder("Rosette", (x, y - 0.004, z + d * 0.055), 0.0085, 0.004, metal, sash, (pi / 2, 0, 0), 0.001)
        cylinder("Slotted screw", (x, y - 0.007, z + d * 0.055), 0.004, 0.003, screw, sash, (pi / 2, 0, 0), 0.0009)
        slot = box("Slot", (x, y - 0.009, z + d * 0.055), (0.006, 0.0005, 0.0009), joints, sash, b=0.0001)
        slot.rotation_euler.y = rand(-1.9, 1.9)
    cylinder("Latch boss", (x, y - 0.013, z), 0.016, 0.022, metal, sash, (pi / 2, 0, 0), 0.002)
    cylinder("Latch neck", (x, y - 0.032, z), 0.009, 0.025, screw, sash, (pi / 2, 0, 0), 0.001)
    curve(
        "Cast handle",
        [
            (x, y - 0.041, z),
            (x + 0.004 * sign, y - 0.061, z - 0.016),
            (x + 0.018 * sign, y - 0.064, z - 0.09),
            (x + 0.021 * sign, y - 0.067, z - 0.132),
        ],
        0.0098,
        metal,
        sash,
        [1.1, 0.86, 0.85, 1.26],
    )
    cylinder(
        "Grip tip",
        (x + 0.021 * sign, y - 0.067, z - 0.133),
        0.0125,
        0.015,
        screw,
        sash,
        (0.06, -sign * 0.15, 0),
        0.004,
    )
    curve(
        "Tongue",
        [(x, y - 0.019, z), (x - 0.041 * sign, y - 0.019, z), (x - 0.061 * sign, y + 0.001, z)],
        0.0068,
        metal,
        sash,
    )


def panel_pin(parent, x, z, dy=-0.0255):
    # A few sunk iron pins below the paint. A tiny rim catches side light.
    obj = cylinder(
        "Panel pin", (x, dy, z), rand(0.00125, 0.0022), 0.0014, metal, parent, (pi / 2, 0, 0), 0.0004, n=16
    )
    return obj


def sash(side, angle):
    sign = 1 - 2 * side
    frame = create(
        "Left casement" if not side else "Right casement", None, loc=(0.056 + side * (w - 0.112), yd, z0 + 0.052)
    )
    frame.rotation_euler.z = -sign * radians(angle)
    width = w / 2 - 0.058
    height = h - 0.11
    cx = sign * width / 2
    for i in (0, 1):
        x = sign * (0.026 + i * (width - 0.052))
        box("Stile", (x, 0, height / 2), (0.052, 0.049, height), cream, frame, 0.0027, tile=1.07)
    for edge, z in [(0.097, 0.0485), (0.069, height - 0.0345)]:
        box("Rail", (cx, 0, z), (width - 0.104, 0.049, edge), rail, frame, 0.0021, tile=0.8)
    divisions = val("panes", 3)
    lower = 0.097
    step = (height - 0.069 - 0.097) / divisions
    for i in range(divisions):
        if i:
            box(
                "Muntin", (cx, 0, lower + i * step), (width - 0.103, 0.044, 0.037), cream, frame, 0.0022, tile=0.81
            )
        pane("Window", cx, 0.002, lower + (i + 0.5) * step, width - 0.099, step - 0.016, frame)
    for j in range(2):
        x = sign * (0.022 + j * (width - 0.044))
        for z in (0.027, 0.07, height - 0.049):
            panel_pin(frame, x + rand(-0.002, 0.002), z + rand(-0.002, 0.002))
    for j in range(1, divisions):
        z = lower + j * step
        for d in (-1.0, 1.0):
            cylinder(
                "Beaded muntin",
                (cx, -0.022, z + 0.012 * d),
                0.0038,
                width - 0.11,
                putty,
                frame,
                (0, pi / 2, 0),
                0.00042,
                12,
            )
    for d in (-1.0, 1.0):
        cylinder(
            "Beaded stile",
            (cx + d * (width / 2 - 0.044), -0.024, height / 2 + 0.012),
            0.0041,
            height - 0.172,
            cream,
            frame,
            bevel=0.00045,
            n=12,
        )
    box("Tongue and groove", (cx, -0.025, 0.080), (width - 0.113, 0.006, 0.007), putty, frame, 0.0027)
    for z in (0.18, 1.57):
        cylinder("Hinge", (sign * 0.002, -0.035, z), 0.009, 0.135, metal, frame)
        cylinder("Pin", (sign * 0.002, -0.035, z + 0.07), 0.010, 0.012, screw, frame, bevel=0.002)
        box("Hinge leaf", (sign * 0.022, -0.026, z), (0.029, 0.005, 0.080), metal, frame, 0.0011)
    if side == 0:
        fixture(frame, sign * (width - 0.029), -0.029, 0.743, -1.0)
    else:
        box("Keeper", (sign * (width - 0.021), -0.03, 0.743), (0.029, 0.009, 0.047), metal, frame, 0.002)
    return frame


sash(0, val("angle", 14.0))
sash(1, val("right", 0.0))


def drape(side):
    # Gathered voile. Slow full-height folds with finer, independently varying ripples.
    x0 = val("curtain", -0.137) if not side else w + val("panel", 0.019)
    width = val("drape", 0.465) if not side else val("rightwidth", 0.581)
    n = 168
    m = 74
    vs = []
    faces = []
    uv = []
    for j in range(m + 1):
        v = j / m
        for i in range(n + 1):
            u = i / n
            phase = (
                u * (6.39 + 1.04 * side) * pi
                + side
                + 0.83 * sin(u * 9 + v * 1.2)
                + 0.38 * sin(v * 4.6 + u * 3.7)
                + 0.18 * sin(v * 8 + u * 4.1)
            )
            span = width * (1.0 - 0.23 * v)
            x = x0 + (u - 0.5) * span + 0.009 * sin(phase) + 0.007 * cos(2 * phase + v)
            x += 0.045 * sin(v * 4.5 + 1.5 + side) - 0.013 + (0.079 if side else -0.076) * (1.0 - v) ** 1.62
            fold = (
                (0.038 + 0.008 * sin(v * 3.0)) * sin(phase)
                + 0.017 * sin(phase * 1.97 + 1.5 + u)
                + 0.005 * sin(4.0 * phase + 2.0 * v)
                + 0.0018 * cos(54.0 * u + 6.0 * v)
            )
            y = (
                val("back", -0.46)
                + fold * (1.0 - 0.38 * v)
                - 0.029 * (1.0 - v) * sin(v * 7 + u * 4 + 0.1)
                - 0.026 * side
            )
            z = 0.107 + v * 2.95 + 0.026 * (1.0 - v) * sin(phase + v)
            vs.append((x, y, z))
            uv.append((1.54 * u, 5.61 * v))
            a = j * (n + 1) + i
            if i and j:
                faces.append((a - n - 2, a - n - 1, a, a - 1))
    obj = triangulated("Left voile" if not side else "Right voile", vs, faces, linen, smooth=True, uv=uv)
    for i in (0, n):
        inner = 3 if i == 0 else n - 3
        line = vs[inner :: n + 1]
        curve("Seam", line, 0.00064, linen)
        line = vs[i :: n + 1]
        curve("Rolled hem", line, 0.0018, linen)
    return obj


if val("panels", 1):
    drape(0)
    drape(1)

m = Graph("Morning air", True)
env = m.n("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(str(next(materials.glob("salt_rock_beach_sunrise_hdri_*.exr"))))
mapping = m.n(
    "ShaderNodeMapping",
    {
        "Vector": m.n("ShaderNodeTexCoord").outputs["Generated"],
        "Rotation": (radians(val("pitch", 0.0)), radians(val("yaw", 0.0)), radians(val("spin", 0.0))),
    },
)
attach(env, mapping.outputs[0], 0)
# Allow the sun in the background photograph to bloom without casting a second key.
limit = m.n("ShaderNodeVectorMath")
limit.operation = "MINIMUM"
attach(limit, env.outputs[0], 0)
attach(limit, (3.0, 3.0, 3.0), 1)
rays = m.n("ShaderNodeLightPath")
visible = m.math("MAXIMUM", rays.outputs["Is Camera Ray"], rays.outputs["Is Transmission Ray"])
sky = m.mix(limit.outputs[0], env.outputs[0], visible)
sky = m.mix(sky, (0.752, 1.022, 1.552), val("cool", 0.35), "MULTIPLY")
back = m.n("ShaderNodeBackground", {"Color": sky, "Strength": val("sky", 0.48)})
m.finish(back.outputs[0])

# Scanned ivy blades, each bent along the midrib and attached to a petiole.
g = Graph("Hedera")
path = "ivy/LeafSet017"


def leafscan(kind, color=False):
    node = g.n("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(materials / (path + "_2K-JPG_" + kind + ".jpg")), check_existing=True)
    if not color:
        node.image.colorspace_settings.name = "Non-Color"
    return node.outputs[0]


scan = leafscan("Color", True)
mask = leafscan("Opacity")
norm = g.n("ShaderNodeNormalMap", {"Color": leafscan("NormalGL"), "Strength": 0.6}).outputs[0]
albedo = g.mix(scan, (0.59, 0.795, 0.61), 0.88, "MULTIPLY")
green = g.n("ShaderNodeBsdfPrincipled", {"Base Color": albedo, "Roughness": 0.5, "Normal": norm})
thin = g.n(
    "ShaderNodeBsdfTranslucent", {"Color": g.mix(scan, (1.2, 1.6, 0.608), 0.63, "MULTIPLY"), "Normal": norm}
)
body = g.n("ShaderNodeMixShader", {0: 0.465, 1: green.outputs[0], 2: thin.outputs[0]})
alpha = g.n("ShaderNodeMixShader", {0: mask, 1: g.n("ShaderNodeBsdfTransparent").outputs[0], 2: body.outputs[0]})
leaves = g.finish(alpha.outputs[0])
stem = basic("Petiole", (0.089, 0.105, 0.019), 0.49)
bark = basic("Old vine", (0.058, 0.028, 0.013), 0.74)
blades = []
tiles = [
    (104, 146, 207, 1, 155),
    (346, 136, 199, 15, 154),
    (105, 293, 210, 161, 316),
    (356, 276, 199, 172, 307),
    (111, 440, 218, 315, 458),
    (349, 440, 193, 314, 458),
]


def lamina(base, tip, front=(0.0, -1.0, 0.2), twist=0.0, shape=None, n=6):
    tip = Vector(tip)
    base = Vector(base)
    delta = tip - base
    scale = delta.length
    direction = delta.normalized()
    side = direction.cross(Vector(front)).normalized()
    side = Matrix.Rotation(twist, 3, direction) @ side
    facing = side.cross(direction).normalized()
    cx, cy, dx, top, bot = tiles[rng.randrange(6) if shape is None else shape]
    xyz = []
    faces = []
    uv = []
    bend = rand(0.027, 0.103)
    edge = rand(0.048, 0.169)
    sweep = rand(-0.06, 0.065)
    for j in range(n + 1):
        y = bot + (top - bot) * j / n
        v = (cy - y) / (cy - top - 6)
        for i in range(n + 1):
            u = (i / n - 0.5) * dx / (cy - top - 6)
            pos = base + delta * v + side * (u + sweep * v * v) * scale
            pos += facing * scale * (4.0 * bend * v * (1 - v) - edge * abs(u) + 0.034 * sin(9 * u) * v)
            xyz.append(pos)
            uv.append(((cx + (i / n - 0.5) * dx) / 460, 1 - y / 460))
            k = j * (n + 1) + i
            if i and j:
                faces.append((k - n - 2, k - n - 1, k, k - 1))
    obj = triangulated("Ivy", xyz, faces, leaves, smooth=True, uv=uv)
    blades.append(obj)
    return obj


def shoot(label, coords, radius, tips):
    curve(
        label, coords, radius * 1.13, bark, None, [1.0 - 0.85 * i / (len(coords) - 1) for i in range(len(coords))]
    )
    for index, base, end, twist, shape in tips:
        source = Vector(coords[index])
        mid = (source + Vector(base)) * 0.5 + Vector((0, 0.005, 0.006))
        curve("Stem", [source, mid, base], 0.0018, stem, None, [1.24, 0.93, 0.63])
        lamina(
            base,
            end,
            front=Vector((-0.27, -0.32, 1.0)) if label == "On the sill" else Vector((-0.437, -1.0, 0.28)),
            twist=twist,
            shape=shape,
            n=14,
        )


if val("growth", 1):
    shoot(
        "Toward the light",
        [
            (1.26, 0.413, 2.74),
            (1.103, 0.353, 2.649),
            (1.004, 0.389, 2.555),
            (0.88, 0.423, 2.418),
            (0.841, 0.446, 2.312),
            (0.749, 0.426, 2.275),
        ],
        0.004,
        [
            (1, (1.134, 0.386, 2.577), (1.121, 0.356, 2.432), -0.1, 5),
            (2, (0.95, 0.346, 2.604), (0.78, 0.39, 2.586), -0.42, 4),
            (2, (1.020, 0.307, 2.48), (1.061, 0.38, 2.342), 0.3, 2),
            (3, (0.846, 0.393, 2.419), (0.732, 0.399, 2.31), -0.55, 2),
            (4, (0.886, 0.39, 2.284), (0.959, 0.387, 2.184), 0.48, 0),
            (5, (0.753, 0.42, 2.279), (0.735, 0.421, 2.164), -0.58, 1),
        ],
    )
    shoot(
        "Low growth at right",
        [(1.4, 0.37, 1.06), (1.2, 0.346, 1.05), (1.05, 0.322, 1.073), (0.947, 0.375, 1.12), (0.782, 0.421, 1.093)],
        0.004,
        [
            (1, (1.14, 0.32, 1.052), (1.172, 0.303, 0.934), -0.35, 2),
            (2, (1.012, 0.281, 1.145), (0.924, 0.264, 1.276), 0.12, 0),
            (2, (1.05, 0.268, 1.07), (1.176, 0.256, 1.027), -0.12, 1),
            (3, (0.869, 0.309, 1.098), (0.722, 0.251, 1.18), -0.04, 3),
            (4, (0.764, 0.287, 1.011), (0.605, 0.276, 0.939), -0.32, 0),
        ],
    )
    shoot(
        "Outside",
        [
            (1.528, 0.363, 2.834),
            (1.316, 0.325, 2.605),
            (1.245, 0.342, 2.47),
            (1.158, 0.293, 2.28),
            (1.231, 0.266, 2.064),
            (1.215, 0.302, 1.974),
        ],
        0.0045,
        [
            (1, (1.19, 0.32, 2.57), (1.06, 0.31, 2.471), 0.13, 0),
            (2, (1.281, 0.30, 2.44), (1.359, 0.26, 2.33), -0.82, 2),
            (2, (1.17, 0.278, 2.45), (1.047, 0.309, 2.34), -0.4, 3),
            (3, (1.117, 0.325, 2.26), (1.008, 0.35, 2.223), 0.58, 1),
            (3, (1.205, 0.33, 2.24), (1.283, 0.34, 2.13), 0.06, 0),
            (4, (1.171, 0.32, 2.075), (1.098, 0.31, 2.01), -0.85, 3),
            (5, (1.208, 0.331, 1.958), (1.224, 0.343, 1.856), 0.58, 0),
        ],
    )
    shoot(
        "Over the bottom rail",
        [
            (1.469, 0.37, 1.431),
            (1.258, 0.338, 1.186),
            (1.206, 0.291, 1.063),
            (1.084, 0.268, 1.001),
            (0.951, 0.31, 0.93),
            (0.73, 0.256, 0.956),
        ],
        0.006,
        [
            (1, (1.279, 0.31, 1.135), (1.41, 0.309, 1.034), 0.35, 2),
            (2, (1.179, 0.27, 1.177), (1.066, 0.264, 1.236), -0.62, 0),
            (3, (1.104, 0.306, 0.984), (1.169, 0.332, 0.892), -0.4, 1),
            (4, (0.921, 0.279, 0.984), (0.884, 0.258, 1.119), 0.32, 3),
            (5, (0.741, 0.28, 0.958), (0.595, 0.268, 1.019), -0.71, 0),
        ],
    )
    shoot(
        "On the sill",
        [
            (0.78, 0.26, 0.931),
            (0.697, 0.18, 0.911),
            (0.692, 0.057, 0.864),
            (0.741, -0.013, 0.839),
            (0.825, -0.125, 0.841),
            (0.936, -0.199, 0.82),
        ],
        0.0035,
        [
            (2, (0.657, 0.039, 0.86), (0.568, -0.015, 0.813), 0.25, 1),
            (3, (0.702, -0.086, 0.875), (0.543, -0.149, 0.911), 0.32, 0),
            (4, (0.799, -0.123, 0.878), (0.661, -0.286, 0.817), -0.09, 2),
            (5, (0.966, -0.166, 0.863), (1.058, -0.298, 0.827), -0.16, 3),
        ],
    )


sun = bpy.data.lights.new("First light", "SUN")
sun.angle = radians(val("disc", 1.6))
sun.energy = val("light", 14.0)
sun.color = (1.0, val("green", 0.778), val("blue", 0.474))
direction = Vector((val("sx", 1.32), 1.0, val("sz", 0.72)))
source = create("First light", sun, loc=direction * 10)
source.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()


def bounce(label, pos, target, color, power, radius):
    light = bpy.data.lights.new(label, "AREA")
    light.energy = power
    light.color = color
    light.shape = "DISK"
    light.size = radius
    node = create(label, light, loc=pos)
    node.visible_camera = False
    node.visible_glossy = False
    node.visible_transmission = False
    node.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    return node


bounce(
    "Return from sunlit floor",
    (1.415, -1.13, 0.31),
    (0.48, 0.12, 1.26),
    (1.0, 0.845, 0.69),
    val("floor", 16.0),
    1.76,
)
bounce(
    "Sky through opening", (0.66, 0.435, 2.041), (0.68, -0.3, 1.27), (0.85, 0.94, 1.0), val("window", 21.0), 1.27
)
# Morning light through small breaks in the canopy.
if val("beam", 0.0):
    profiles = [
        (0.376, 2.435, 0.93, 0.97),
        (0.34, 2.154, 1.13, 1.07),
        (0.42, 1.812, 0.855, 0.59),
        (0.48, 1.729, 0.28, 0.075),
    ]
    if portrait:
        profiles = [
            (0.331, 2.56, 0.79, 0.84),
            (0.342, 2.129, 0.94, 0.97),
            (0.357, 1.744, 0.58, 0.48),
            (0.483, 1.778, 0.81, 0.92),
            (0.746, 2.556, 0.56, 1.16),
        ]
    for n, (x, z, spread, energy) in enumerate(profiles):
        ray = Vector((val("r_x", 1.49), 1.0, val("r_z", 0.786)))
        p = Vector((x + val("ray_x", 0.0), yd, z + val("ray_z", 0.0)))
        t = bpy.data.lights.new("Filtered sun " + str(n + 1), "SPOT")
        t.energy = val("beam", 0.0) * energy
        t.color = (1.0, 0.696, 0.357)
        t.spot_size = radians(val("spread", 2.6) * spread)
        t.spot_blend = 0.985
        t.shadow_soft_size = 0.027
        src = create("Break in canopy", t, loc=p + ray * 1.87)
        src.rotation_euler = (-ray).to_track_quat("-Z", "Y").to_euler()
        src.visible_glossy = False
        src.visible_transmission = False
        src.visible_diffuse = bool(val("diffuse", 0))
# A muted, broad reflection of the opposite wall along the edge of the metal.
bounce("Reflected glint", (-0.93, -1.05, 2.48), (0.61, 0.02, 1.56), (1.0, 0.841, 0.646), val("glint", 0.78), 0.37)
if val("fog", 0.04) > 0:
    m = Graph("Window light in air")
    vol = m.n(
        "ShaderNodeVolumeScatter",
        {"Color": (1.0, 0.96, 0.87), "Density": val("fog", 0.04), "Anisotropy": val("aniso", 0.31)},
    )
    attach(m.out, vol.outputs[0], "Volume")
    box("Air in room", (0.0, -2.445, 1.622), (8.0, 4.876, 3.14), m.m, b=0)
cam = bpy.data.cameras.new("Photograph")
eye = Vector((val("cx", -1.74), val("cy", -3.95), val("cz", 1.515)))
target = Vector((val("tx", -0.24), 0.0, val("tz", 1.512)))
s.camera = create("Photograph", cam, loc=eye)
s.camera.rotation_euler = (target - eye).to_track_quat("-Z", "Y").to_euler()
s.camera.rotation_euler.rotate_axis("Z", val("roll", -0.006))
cam.lens = val("lens", 42.5)
cam.clip_start = 0.06
cam.dof.use_dof = bool(val("dof", 1))
cam.dof.aperture_fstop = val("stop", 3.4)
cam.dof.aperture_blades = 8
cam.dof.focus_distance = (Vector((0.4, 0.01, 1.41)) - eye).length + val("focus", 0.0)

# Restrained optical spill, kept in scene-linear light before AgX.
if val("bloom", 0.14) > 0.0:
    s.render.use_compositing = True
    lens_tree = bpy.data.node_groups.new("Lens", "CompositorNodeTree")
    s.compositing_node_group = lens_tree
    lens_tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    render = lens_tree.nodes.new("CompositorNodeRLayers")
    glow = lens_tree.nodes.new("CompositorNodeGlare")
    glow.inputs["Type"].default_value = "Fog Glow"
    glow.inputs["Quality"].default_value = "High"
    glow.inputs["Threshold"].default_value = val("threshold", 1.35)
    glow.inputs["Size"].default_value = val("radius", 0.613)
    glow.inputs["Strength"].default_value = val("bloom", 0.14)
    glow.inputs["Saturation"].default_value = 0.985
    attach(glow, render.outputs["Image"], 0)
    lens_node = lens_tree.nodes.new("CompositorNodeLensdist")
    lens_node.inputs["Dispersion"].default_value = val("disp", 0.002)
    lens_node.inputs["Distortion"].default_value = 0.0022
    lens_node.inputs["Fit"].default_value = False
    attach(lens_node, glow.outputs["Image"])
    group_out = lens_tree.nodes.new("NodeGroupOutput")
    attach(group_out, lens_node.outputs["Image"])
    for i, node in enumerate((render, glow, lens_node, group_out)):
        node.location = (i * 300.0, 0.0)


# Leave a project that can be reopened and lit again without the source maps.
def arrange_material(tree):
    if tree is None:
        return
    depth = {}

    def visit(node, k):
        if k <= depth.get(node, -1):
            return
        depth[node] = k
        for sock in node.inputs:
            for link in sock.links:
                visit(link.from_node, k + 1)

    for node in tree.nodes:
        if node.type in ("OUTPUT_MATERIAL", "OUTPUT_WORLD"):
            visit(node, 0)
    for level in set(depth.values()):
        col = [node for node, n in depth.items() if n == level]
        for i, node in enumerate(col):
            node.location = (-level * 335.0, (0.5 * (len(col) - 1) - i) * 780.0)


for owner in [s.world, *bpy.data.materials]:
    arrange_material(owner.node_tree)

for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.region_3d.view_perspective = "CAMERA"
        view.region_3d.view_camera_zoom = 0
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"
        view.camera = s.camera
for obj in s.objects:
    if obj.name == "Air in room":
        obj.display_type = "WIRE"
s.name = "Morning by the sea — " + ("portrait" if s.render.resolution_x < s.render.resolution_y else "landscape")
bpy.data.texts.new("About the scene").write("""Morning by the sea
A window for Abdulrazak Armanazi.

Cycles. The camera is fixed. Along with First light, the Break in canopy
lights shape the shafts in the air. Left casement pivots at the hinge.
All image maps are packed. No scripts or add-ons are needed to render.

Materials from Poly Haven, CC0
https://polyhaven.com/a/salt_rock_beach_sunrise
https://polyhaven.com/a/grey_plaster_02
https://polyhaven.com/a/wood_peeling_paint_weathered
https://polyhaven.com/a/rough_wood
https://polyhaven.com/a/wood_table_worn
https://polyhaven.com/a/rough_linen
https://polyhaven.com/a/rusty_metal_04

Leaf scan from ambientCG, CC0
https://ambientcg.com/view?id=LeafSet017
""")
bpy.ops.file.pack_all()
s.render.filepath = "//" + name + ".png"
bpy.ops.wm.save_as_mainfile(filepath=str(root / (name + ".blend")), compress=True, relative_remap=False)
s.render.filepath = str(root / (name + ".png"))

if args.render:
    bpy.ops.render.render(write_still=True)
