"""Run from the repository root with blender -b -t 4 --python scripts/atlas_still.py."""

from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
dest = Path.cwd() / "site/assets/evolution"
bpy.ops.import_scene.gltf(filepath=str(dest / "formula.glb"))
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.48, 0.55, 0.65)
scene.render.engine = "CYCLES"
scene.cycles.samples = 20
scene.cycles.use_denoising = False
scene.render.resolution_x = 1440
scene.render.resolution_y = 720
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 89
scene.render.image_settings.color_mode = "RGBA"
for material in bpy.data.materials:
    if not material.use_nodes:
        continue
    shader = material.node_tree.nodes.get("Principled BSDF")
    if shader:
        if "primary" in material.name:
            shader.inputs["Base Color"].default_value = (0.56, 0.01, 0.005, 1)
        if "accent" in material.name:
            shader.inputs["Base Color"].default_value = (0.015, 0.017, 0.024, 1)
        shader.inputs["Roughness"].default_value = 0.29 if "paint" in material.name else 0.51
for xyz, power in [((-4, -2, 6), 680), ((3, 0, 4), 480), ((0, 4, 4), 540)]:
    bpy.ops.object.light_add(type="AREA", location=xyz)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.size = 4
    lamp.rotation_euler = (-Vector(xyz)).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.camera_add(location=(6.2, -5, 3.85))
scene.camera = cam = bpy.context.object
cam.rotation_euler = (Vector((0, 0, 0.35)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.type = "ORTHO"
cam.data.ortho_scale = 6.5
scene.render.filepath = str(dest / "assembly.webp")
bpy.ops.render.render(write_still=True)
