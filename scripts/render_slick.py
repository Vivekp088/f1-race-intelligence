"""Render the standalone rear slick for the wheel guide with Blender 4.3 + Cycles.

blender -b -t 4 -P render_slick.py -- /absolute/path/to/studies

The tire profile uses nominal 405/720-18 proportions from Pirelli's 18-inch
technical introduction. Cross sections, hub, cover and lettering are original
illustrations. No team CAD, sponsor decals or photographic textures.
https://press.pirelli.com/a-look-into-the-future-of-formula-1-with-new-18-inch-tyres-for-2022-cars/
"""

from pathlib import Path
from math import sin, cos, pi, tau
import random
import sys
import bpy
from mathutils import Vector

output = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else Path.cwd()
(output / "cards").mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = 120
sc.cycles.adaptive_threshold = 0.035
sc.cycles.max_bounces = 4
sc.cycles.use_denoising = False
sc.world = bpy.data.worlds.new("Studio")
sc.world.color = (0.10, 0.14, 0.20)
sc.view_settings.look = "AgX - Medium High Contrast"
rng = random.Random(7)


def paint(name, rgb, rough=0.36, metal=0.0, grain=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs[0].default_value = (*rgb, 1.0)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if grain:
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 190
        noise.inputs["Detail"].default_value = 2
        noise.inputs["Roughness"].default_value = 0.65
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.004
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return m


bg = paint("Seamless", (0.026, 0.039, 0.069), 0.65)
black = paint("Slick", (0.014, 0.016, 0.020), 0.54, grain=0.22)
side = paint("Sidewall", (0.011, 0.012, 0.016), 0.51, grain=0.18)
mold = paint("Raised rubber", (0.024, 0.025, 0.030), 0.39)
shadow = paint("Recess", (0.0025, 0.0025, 0.003), 0.70)
medium = paint("Medium compound", (1.0, 0.68, 0.006), 0.54)
red = paint("Red segment", (0.85, 0.019, 0.008), 0.36)
blue = paint("Blue segment", (0.011, 0.165, 0.764), 0.36)
green = paint("Green segment", (0.013, 0.32, 0.118), 0.36)
yellow = paint("Yellow segment", (1.0, 0.49, 0.004), 0.36)
stripe = paint("Inner rim paint", (0.80, 0.91, 0.02), 0.42)
fontfile = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
marking = bpy.data.fonts.load(str(fontfile)) if fontfile.exists() else None
gray = paint("Panel", (0.032, 0.043, 0.062), 0.32, 0.46, 0.14)
dark = paint("Carbon", (0.018, 0.023, 0.035), 0.29, 0.50, 0.18)
alloy = paint("Rim lip", (0.13, 0.161, 0.21), 0.28, 0.79)
ti = paint("Axle", (0.42, 0.44, 0.5), 0.27, 0.83)
gold = paint("Locking nut", (0.61, 0.29, 0.065), 0.25, 0.78)
amber = paint("Cover stripe", (1.0, 0.237, 0.013), 0.32, 0.23)
white = paint("Label", (0.71, 0.69, 0.67), 0.54)
C = 0.995


def mesh(name, verts, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, data)
    sc.collection.objects.link(obj)
    data.materials.append(mat)
    if smooth:
        data.polygons.foreach_set("use_smooth", [True] * len(faces))
    return obj


def skin(name, mat, section, start=0, span=tau, count=240, notches=0):
    """Revolve a radial/axial section around the wheel axis."""
    verts, faces = [], []
    if notches:
        count = 4 * notches
    whole = span == tau
    steps = count if whole else count + 1
    n = len(section)
    for i in range(steps):
        a = start + i * span / count
        for j, (r, y) in enumerate(section):
            if notches:
                r *= 1 if (i // 2) % 2 else 0.86
            verts.append((r * cos(a), y, C + r * sin(a)))
            if j and i < count:
                v = i * n + j
                w = ((i + 1) % steps) * n + j
                faces.append((v - 1, w - 1, w, v))
    return mesh(name, verts, faces, mat, smooth=not notches)


def lip(name, mat, r, y, t, start=0, span=tau):
    profile = [(r + t * cos(tau * i / 10), y + t * sin(tau * i / 10)) for i in range(11)]
    return skin(name, mat, profile, start, span, max(10, int(224 * span / tau)))


def cylinder(mat, r, y, depth, off=0, a=0, n=96):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=n, radius=r, depth=depth, location=(off * cos(a), y, C + off * sin(a)), rotation=(pi / 2, 0, 0)
    )
    o = bpy.context.object
    o.data.materials.append(mat)
    b = o.modifiers.new("Edge radius", "BEVEL")
    b.width = min(r * 0.1, depth * 0.2, 0.005)
    b.segments = 3
    o.modifiers.new("Normals", "WEIGHTED_NORMAL")


# The smooth crown, rolled shoulders and bead are independent surfaces.
skin(
    "Full-width slick",
    black,
    [
        (0.872, -0.542),
        (0.906, -0.536),
        (0.939, -0.526),
        (0.967, -0.509),
        (0.985, -0.487),
        (0.994, -0.457),
        (0.997, -0.402),
        (0.999, -0.265),
        (1.0, -0.06),
        (1.0, 0.064),
        (0.999, 0.265),
        (0.997, 0.402),
        (0.994, 0.457),
        (0.985, 0.487),
        (0.967, 0.509),
        (0.939, 0.526),
        (0.906, 0.536),
        (0.872, 0.542),
    ],
)
for s in [-1, 1]:
    skin(
        "Sidewall",
        side,
        [
            (r, s * y)
            for r, y in [
                (0.886, 0.54),
                (0.862, 0.548),
                (0.83, 0.559),
                (0.805, 0.5625),
                (0.758, 0.5625),
                (0.716, 0.555),
                (0.69, 0.545),
                (0.669, 0.532),
                (0.652, 0.523),
                (0.63, 0.511),
                (0.623, 0.482),
            ]
        ],
    )
for r, y, t in [
    (0.670, 0.533, 0.006),
    (0.687, 0.543, 0.003),
    (0.717, 0.555, 0.002),
    (0.846, 0.554, 0.002),
    (0.88, 0.542, 0.003),
    (0.89, 0.54, 0.0018),
    (0.93, 0.529, 0.001),
]:
    lip("Molding", mold, r, -y, t)
for y in (-0.408, -0.398, 0.112, 0.117, 0.24, 0.39):
    lip("Parting line", black, 0.999 - y * y * 0.012, y, 0.00075)
# The very small round dots on a slick indicate remaining depth.
for a in (0.06, 1.47, 2.88):
    for y in (-0.369, -0.069, 0.249):
        p = 0.9996 - 0.014 * y * y
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=18,
            radius=0.009,
            depth=0.0016,
            location=(p * cos(a), y, C + p * sin(a)),
            rotation=(0, pi / 2 - a, 0),
        )
        bpy.context.object.data.materials.append(shadow)

# Yellow identification bands. Small inspection label and witness dots.
for a in (0.0, pi):
    skin("Sidewall color", medium, [(0.794, -0.564), (0.815, -0.564), (0.826, -0.561)], a - 0.89, 1.78, 96)
    for i in (-1, 1):
        skin(
            "Compound tick",
            medium,
            [(0.795, -0.564), (0.816, -0.564), (0.826, -0.561)],
            a + i * 0.927 - 0.016,
            0.032,
            3,
        )
for i in range(62):
    r = rng.uniform(0.701, 0.709)
    a = -0.4 - 0.004 * i
    skin("Inspection code", white, [(r, -0.556), (0.739, -0.563)], a, 0.0038 * rng.random(), 2)
for m, a in [(amber, -0.29), (white, -0.33), (white, 2.75)]:
    cylinder(m, 0.010, -0.56, 0.008, 0.728, a, 16)


def letters(label, angle, radius, h, spacing, ink, reverse=False):
    # Use Blender’s default typeface on machines without DejaVu Sans.
    for i, char in enumerate(label):
        a = angle - (i - (len(label) - 1) / 2) * spacing * (-1 if reverse else 1)
        curve = bpy.data.curves.new("Mark", type="FONT")
        curve.body = char
        curve.align_x = curve.align_y = "CENTER"
        curve.size = h
        curve.extrude = 0.001
        if marking:
            curve.font = marking
        curve.offset = 0
        curve.shear = 0.105
        curve.materials.append(ink)
        obj = bpy.data.objects.new("Mark", curve)
        sc.collection.objects.link(obj)
        obj.location = (radius * cos(a), -0.565, C + radius * sin(a))
        obj.rotation_euler = (pi / 2, pi / 2 - a + (pi if reverse else 0), 0)
        obj.scale.x = 1.1


letters("MEDIUM", pi / 2, 0.796, 0.162, 0.166, medium)
letters("405/720-18", -pi / 2, 0.796, 0.106, 0.111, medium, True)
letters("REAR", 0.44, 0.741, 0.042, 0.043, mold)
letters("ROTATION", pi - 0.32, 0.742, 0.034, 0.034, mold)


# Barrel, outer wheel flange, flat aero fairing, and retaining ring.
skin("Barrel", dark, [(0.61, -0.507), (0.612, 0.51), (0.651, 0.51), (0.651, -0.52), (0.61, -0.507)])
lip("Machined bead", alloy, 0.636, -0.522, 0.016)
lip("Inset", shadow, 0.613, -0.514, 0.012)
lip("Flange", ti, 0.637, -0.536, 0.0025)
skin(
    "Wheel cover",
    gray,
    [
        (0.191, -0.395),
        (0.193, -0.419),
        (0.199, -0.44),
        (0.223, -0.456),
        (0.286, -0.465),
        (0.42, -0.479),
        (0.545, -0.493),
        (0.584, -0.495),
        (0.6, -0.492),
        (0.608, -0.483),
        (0.611, -0.46),
        (0.605, -0.438),
        (0.19, -0.388),
    ],
)
skin("Carbon inset", dark, [(0.27, -0.464), (0.35, -0.477), (0.425, -0.484), (0.496, -0.488)])
lip("Formed edge", alloy, 0.598, -0.493, 0.003)
lip("Bead trim", alloy, 0.576, -0.496, 0.003)
lip("Inner trim", alloy, 0.271, -0.466, 0.005)
lip("Cover aperture", alloy, 0.199, -0.44, 0.005)
lip("Inner aperture", shadow, 0.187, -0.416, 0.007)
for i in range(8):
    a = i * pi / 4 + 0.177
    cylinder(shadow, 0.009, -0.495, 0.005, 0.542, a, 16)
    cylinder(ti, 0.005, -0.498, 0.004, 0.542, a, 6)
# Illustrative valve and stem located near the outer bead.
for m, radius, y, depth, points in [
    (shadow, 0.037, -0.496, 0.010, 36),
    (ti, 0.025, -0.501, 0.008, 6),
    (gold, 0.018, -0.514, 0.024, 24),
    (dark, 0.016, -0.531, 0.016, 12),
    (ti, 0.011, -0.540, 0.004, 12),
]:
    cylinder(m, radius, y, depth, 0.544, -0.135, points)
# The four painted arcs are schematic in the style of the 2025 car photograph.
for i, painted in enumerate([red, blue, green, yellow]):
    a = i * pi / 2 + 1.47
    skin(
        "Cover quadrant",
        painted,
        [(0.323, -0.475), (0.372, -0.482), (0.428, -0.489), (0.472, -0.492)],
        a,
        pi / 2 - 0.006,
        68,
    )
lip("Hub stripe", stripe, 0.244, -0.463, 0.019)
# Cooling plenum and center hub, seen through the gun access opening.
cylinder(dark, 0.452, 0.08, 0.482)
cylinder(black, 0.334, -0.215, 0.185)
cylinder(alloy, 0.195, -0.331, 0.076)
cylinder(shadow, 0.177, -0.379, 0.093)
cylinder(ti, 0.143, -0.422, 0.059)
cylinder(dark, 0.131, -0.452, 0.031)
lip("Retainer", gold, 0.122, -0.47, 0.009)
skin(
    "Twelve-lobe socket",
    gold,
    [(0.095, -0.46), (0.103, -0.472), (0.103, -0.537), (0.094, -0.55), (0.071, -0.55), (0.068, -0.504)],
    count=48,
    notches=12,
)
cylinder(gold, 0.084, -0.51, 0.076)
cylinder(ti, 0.068, -0.555, 0.018)
lip("Machined collar", alloy, 0.051, -0.565, 0.008)
cylinder(shadow, 0.049, -0.561, 0.01)
for i in range(12):
    cylinder(black, 0.008, -0.456, 0.011, 0.136, i * tau / 12, 12)

# Studio cove with blue reflected fill and warm keys as in the anatomy cards.
bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, 0))
bpy.context.object.data.materials.append(bg)


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


for point, watt, tint, side_a, side_b in [
    ((-3, -4, 6), 465, (1, 0.94, 0.86), 4, 3),
    ((1.5, 3, 4.8), 578, (0.64, 0.82, 1), 3.5, 1.4),
    ((5, -1.2, 1.9), 120, (1, 0.88, 0.79), 4, 1.2),
    ((-4, 0, 2.1), 158, (0.48, 0.74, 1), 2, 2),
    ((-1, -5, 1.3), 76, (0.77, 0.85, 1.0), 2.6, 0.68),
]:
    bpy.ops.object.light_add(type="AREA", location=point)
    obj = bpy.context.object
    obj.data.energy = watt
    obj.data.color = tint
    obj.data.shape = "RECTANGLE"
    obj.data.size = side_a
    obj.data.size_y = side_b
    aim(obj, (0, 0, 0.86))

bpy.ops.object.camera_add(location=(4.65, -5.9, 3.39))
cam = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 4.53
aim(cam, (0, 0, 0.975))
sc.camera = cam
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "WEBP"
for folder, w, h, quality in [("cards", 480, 270, 84), ("", 864, 486, 86)]:
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.image_settings.quality = quality
    sc.render.filepath = str(output / folder / "rubber.webp")
    bpy.ops.render.render(write_still=True)
