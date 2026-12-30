"""Render the layers for moving linen, ivy, shadows and scattered sunlight."""

import argparse
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

if not bpy.app.background:
    raise RuntimeError("Run this pass in a background Blender process.")

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("view", choices=("landscape", "portrait"))
parser.add_argument("layer", choices=("behind", "coverage", "shadows", "rays", "floor"))
parser.add_argument("--optix", action="store_true")
parser.add_argument("--output", type=Path)
parser.add_argument("--input", type=Path)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
if args.layer == "floor" and args.view != "portrait":
    parser.error("Only the portrait view includes the floor.")
studio = Path(__file__).resolve().parent
output = (args.output or studio / "output").resolve()
output.mkdir(parents=True, exist_ok=True)
portrait = args.view == "portrait"
name = "Morning-portrait" if portrait else "Morning"
bpy.ops.wm.open_mainfile(filepath=str((args.input or studio / "output") / (name + ".blend")))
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

# Keep the lens center and glow in the same place as the original render.
render.use_border = True
render.use_crop_to_border = False
render.border_min_x = 0.125 if portrait else 0.375
render.border_max_x = 1.0
render.border_min_y = 0.25 if portrait else 0.0
render.border_max_y = 1.0
render.image_settings.color_depth = "8"
render.image_settings.color_mode = "RGB"
render.filepath = str(output / (args.view + "-" + args.layer + ".png"))

# The remaining leaves overlap the frame or lie on the sill. The stems are anchors.
loose = {f"Ivy.{index:03}" for index in (5, 7, 10, 14, 15, 17, 19, 22)}
fabric = [obj for obj in scene.objects if obj.name.startswith(("Left voile", "Right voile", "Rolled hem", "Seam"))]
leaves = [scene.objects[key] for key in loose]


def emission(material, value):
    graph = material.node_tree
    node = graph.nodes.new("ShaderNodeEmission")
    node.inputs[0].default_value = (value, value, value, 1.0)
    return node.outputs[0]


def relight(material, value, *, cutout=False):
    graph = material.node_tree
    output_node = next(node for node in graph.nodes if node.type == "OUTPUT_MATERIAL")
    socket = output_node.inputs[0]
    if cutout:
        # Keep the scan's alpha or the linen's angle-dependent transmission.
        mix = socket.links[0].from_node
        socket = mix.inputs[1 if material.name == "Ivory sheer" else 2]
    graph.links.new(emission(material, value), socket)


def shadows():
    # Change only the leaves' occlusion of the sun. Keep the glass, camera,
    # indirect illumination and visible geometry identical between samples.
    w, h = (600, 960) if portrait else (1600, 900)
    left, top, right, bottom = (285, 296, 564, 427) if portrait else (915, 620, 1370, 775)
    render.resolution_x, render.resolution_y = w, h
    render.border_min_x, render.border_max_x = left / w, right / w
    render.border_min_y, render.border_max_y = 1 - bottom / h, 1 - top / h
    scene.cycles.samples = 44
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 6
    normal = scene.camera.rotation_euler.to_matrix() @ Vector((0, 0, 1))
    casters = []
    for index, strength, twist in [(7, 0.74, 1), (10, 0.77, -1), (19, 0.66, -1), (22, 0.77, -1)]:
        stem = scene.objects[f"Stem.{index:03}"]
        base = stem.matrix_world @ stem.data.splines[0].bezier_points[-1].co
        obj = scene.objects[f"Ivy.{index:03}"]
        cast = obj.copy()
        scene.collection.objects.link(cast)
        obj.visible_shadow = False
        for ray in ("camera", "glossy", "diffuse", "transmission", "volume_scatter"):
            setattr(cast, "visible_" + ray, False)
        axis = (obj.matrix_world @ obj.data.vertices[-8].co - base).normalized()
        casters.append((cast, base, axis, strength, twist))
    for pose in range(4):
        for cast, base, axis, strength, twist in casters:
            weight = pose * strength / 3
            cast.matrix_world = (
                Matrix.Translation(base)
                @ Matrix.Rotation(0.145 * weight, 4, normal)
                @ Matrix.Rotation(0.143 * weight, 4, normal.cross(axis).normalized())
                @ Matrix.Rotation(-0.23 * weight * twist, 4, axis)
                @ Matrix.Translation(-base)
            )
        render.filepath = str(output / f"{args.view}-sun-{pose}.png")
        bpy.ops.render.render(write_still=True)


def linen_casters():
    # Keep the visible curtains fixed and move just the near panel's shadow.
    group = []
    for obj in fabric:
        if obj.name == "Right voile" or obj.name.endswith((".002", ".003")):
            continue
        cast = obj.copy()
        scene.collection.objects.link(cast)
        obj.visible_shadow = False
        for ray in ("camera", "glossy", "diffuse", "transmission", "volume_scatter"):
            setattr(cast, "visible_" + ray, False)
        group.append(cast)
    return group


def floor():
    # Only the portrait camera sees sunlight falling on the floor. The air is
    # sampled separately in rays(), so keep it out of these differences.
    render.resolution_x, render.resolution_y = 600, 960
    render.border_min_x = render.border_min_y = 0.0
    render.border_max_x = 0.42
    render.border_max_y = 0.32
    scene.cycles.samples = 56
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 4
    scene.objects["Air in room"].hide_render = True
    group = linen_casters()
    # The lower pleat travels about 30 mm at the strongest gust and lifts
    # roughly a quarter as far as it moves sideways.
    for mm in (0, 15, -15, -30):
        for obj in group:
            obj.location = (0.001 * mm, 0.0, -0.00025 * mm)
        render.filepath = str(output / f"{args.view}-floor-{mm}.png")
        bpy.ops.render.render(write_still=True)


def rays():
    # Sample the light scattered in the air at three curtain positions. Moving
    # only the shadow caster leaves the camera and the visible cloth registered.
    render.resolution_x, render.resolution_y = (400, 640) if portrait else (800, 450)
    render.border_min_x = render.border_min_y = 0
    render.border_max_x = 0.85 if portrait else 0.62
    render.image_settings.color_depth = "16"
    scene.cycles.samples = 76
    scene.cycles.max_bounces = 1
    scene.cycles.diffuse_bounces = 0
    scene.cycles.glossy_bounces = 0
    scene.cycles.transmission_bounces = 0
    scene.cycles.volume_bounces = 0
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    # Separate the shafts into channels to preserve the finer penumbrae.
    channels = (0, 1, 2, 2, 0) if portrait else (0, 1, 2, 2)
    for obj in scene.objects:
        if obj.type != "LIGHT":
            continue
        if obj.data.type != "SPOT":
            obj.hide_render = True
            continue
        group = int(obj.name.partition(".")[2] or "0")
        obj.data.color = tuple(1.0 if i == channels[group] else 0.0 for i in range(3))
    layer = bpy.context.view_layer
    layer.cycles.use_pass_volume_direct = True
    tree = scene.compositing_node_group
    layer.update()
    volume = tree.nodes["Render Layers"].outputs["Volume Direct"]
    tree.links.new(volume, tree.nodes["Lens Distortion"].inputs[0])
    render.filepath = str(output / f"{args.view}-volume.png")
    bpy.ops.render.render(write_still=True)

    group = linen_casters()
    for mm in (-45, 45):
        for obj in group:
            obj.location.x = mm * 0.001
        render.filepath = str(output / f"{args.view}-offset-{mm}.png")
        bpy.ops.render.render(write_still=True)


if args.layer == "rays":
    rays()
elif args.layer == "floor":
    floor()
elif args.layer == "shadows":
    shadows()
elif args.layer == "behind":
    render.resolution_x, render.resolution_y = (900, 1440) if portrait else (1600, 900)
    scene.cycles.samples = 24
    scene.cycles.adaptive_threshold = 0.028
    for obj in fabric + leaves:
        obj.visible_camera = False
        obj.visible_transmission = False
else:
    # Render coverage through the actual glass, including refraction, focus and occlusion.
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.render.dither_intensity = 0
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.diffuse_bounces = 0
    scene.cycles.glossy_bounces = 0
    scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0
    for node in scene.compositing_node_group.nodes:
        if node.type == "GLARE":
            node.mute = True
    for obj in scene.objects:
        if obj.type == "LIGHT" or obj.name == "Air in room":
            obj.hide_render = True
    for material in bpy.data.materials:
        if not material.users or not material.node_tree:
            continue
        if material.name in ("Clear drawn glass", "Window light in air"):
            continue
        if material.name == "Ivory sheer":
            relight(material, 1, cutout=True)
        elif material.name == "Hedera":
            relight(material, 0, cutout=True)
        else:
            relight(material, 0)
    leaf = bpy.data.materials["Hedera"].copy()
    relight(leaf, 1, cutout=True)
    for obj in leaves:
        obj.data.materials[0] = leaf

if args.layer in ("behind", "coverage"):
    bpy.ops.render.render(write_still=True)
