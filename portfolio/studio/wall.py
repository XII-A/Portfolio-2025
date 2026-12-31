"""Reframe the portrait scene along the window wall and bake the phone breeze."""

import argparse
import sys
from math import radians, sin
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

if not bpy.app.background:
    raise RuntimeError("Run this pass in a background Blender process.")

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--optix", action="store_true")
parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parent / "output")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
output = args.output.resolve()
bpy.ops.wm.open_mainfile(filepath=str(output / "Morning-portrait.blend"))
scene = bpy.context.scene
render = scene.render
scene.cycles.device = "CPU"
if args.optix:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    if any(device.use for device in prefs.devices):
        scene.cycles.device = "GPU"

# Keep the noise pattern fixed across the difference passes.
scene.cycles.seed = 37
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 3
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = False
scene.cycles.samples = 72
render.use_persistent_data = True
render.resolution_percentage = 100
render.resolution_x = 624
render.resolution_y = 1350
render.image_settings.file_format = "PNG"
render.image_settings.color_depth = "8"
render.image_settings.color_mode = "RGB"

# The wall turns back into the room just beyond the open casement.
plaster = bpy.data.materials["Lime plaster"].copy()
tree = plaster.node_tree
surface = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
color = surface.inputs["Base Color"]
tint = tree.nodes.new("ShaderNodeMixRGB")
tint.blend_type = "MULTIPLY"
tint.inputs[0].default_value = 1
tint.inputs[2].default_value = (0.17655, 0.1498, 0.1284, 1)
tree.links.new(color.links[0].from_socket, tint.inputs[1])
tree.links.new(tint.outputs[0], color)
surface.inputs["Specular IOR Level"].default_value = 0.065
for node in tree.nodes:
    if node.type == "NORMAL_MAP":
        node.inputs["Strength"].default_value = 0.32

bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.715, -2.55, 1.55))
wall = bpy.context.object
wall.name = "Window return"
wall.dimensions = (0.14, 5.1, 3.1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
wall.data.materials.append(plaster)
for loop in wall.data.loops:
    v = wall.data.vertices[loop.vertex_index].co
    wall.data.uv_layers.active.data[loop.index].uv = (v.y / 2.64 + 0.35, v.z / 2.64 + 0.33)
edge = wall.modifiers.new("Edge", "BEVEL")
edge.width = 0.0028
edge.segments = 4

camera = scene.camera
camera.location = (1.27, -2.64, 1.49)
direction = Vector((-0.644, -0.967, 1.22)) - camera.location
camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
camera.rotation_euler.rotate_axis("Z", radians(-0.2))
camera.data.lens = 34.8
camera.data.dof.focus_distance = direction.length
camera.data.dof.aperture_fstop = 6
camera.data.shift_y = 0
scene.objects["Left casement"].rotation_euler.z = -radians(39.5)

# Only the sun and the environment illuminate the wall and the linen.
for obj in scene.objects:
    if obj.type == "LIGHT":
        obj.hide_render = obj.data.type != "SUN"
sun = scene.objects["First light"]
sun.rotation_euler = (-Vector((1.078, 1, 0.585))).to_track_quat("-Z", "Y").to_euler()
sun.data.angle = radians(1.23)
sun.data.energy = 17
sun.data.color = (1, 0.781, 0.502)
sky = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
sky.inputs["Strength"].default_value = 1.07
air = bpy.data.materials["Window light in air"].node_tree
volume = next(n for n in air.nodes if n.type == "VOLUME_SCATTER")
volume.inputs["Density"].default_value = 0.04
volume.inputs["Anisotropy"].default_value = 0.49
scene.view_settings.exposure = 0.6

linen = []
foliage = []
for obj in scene.objects:
    name, _, suffix = obj.name.partition(".")
    if name in ("Left voile", "Right voile", "Seam", "Rolled hem"):
        near = name == "Left voile" or (name in ("Seam", "Rolled hem") and suffix in ("", "001"))
        dx = 0.104 if near else 0
        rail = Matrix.Translation((dx, -0.455, 3.05))
        rest = Matrix.Translation((dx, 0, 0)) @ obj.matrix_world
        linen.append((obj, rail, rest, 1 if near else 0.43))
    if name == "Ivy":
        stem = scene.objects[obj.name.replace("Ivy", "Stem")]
        base = stem.matrix_world @ stem.data.splines[0].bezier_points[-1].co
        axis = (obj.matrix_world @ obj.data.vertices[-8].co - base).normalized()
        i = int(suffix or "0")
        flex = 0.55 + 0.65 * (0.6 + 0.4 * sin(i * 5.67 + 1.5))
        foliage.append((obj, obj.matrix_world.copy(), base, axis, flex, -1 if i % 2 else 1))

# Lighter leaves turn farther than the weighted hem. Every pass uses the
# same rail, stems, camera and sun, including the still at position zero.
for position in (0, -4, 4, -3, 3, -2, 2, -1, 1):
    for obj, rail, rest, exposure in linen:
        sway = exposure * (0.026 + 0.22 * position)
        swing = Matrix.Rotation(sway * 0.008, 4, "Y") @ Matrix.Rotation(-sway * 0.009, 4, "X")
        obj.matrix_world = rail @ swing @ rail.inverted() @ rest
    for obj, rest, base, axis, flex, sign in foliage:
        bend = flex * (0.026 + 0.32 * position)
        normal = Vector((0, -1, 0))
        turn = Matrix.Rotation(bend * 0.086, 4, normal)
        tilt = Matrix.Rotation(bend * sign * 0.105, 4, normal.cross(axis).normalized())
        twist = Matrix.Rotation(-sign * 0.14 * bend, 4, axis)
        obj.matrix_world = Matrix.Translation(base) @ turn @ tilt @ twist @ Matrix.Translation(-base) @ rest

    render.filepath = str(output / f"wall-{position + 4}.png")
    bpy.ops.render.render(write_still=True)
