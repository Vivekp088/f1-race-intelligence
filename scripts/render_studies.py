"""Generate original component studies. Run blender -b -t 6 -P scripts/render_studies.py."""

from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parents[1] / "site/assets/evolution/studies"
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = False
scene.render.resolution_x = 864
scene.render.resolution_y = 486
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 91
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.14, 0.17, 0.23)
scene.view_settings.look = "AgX - Medium High Contrast"


def mat(rgb, metal=0.55, rough=0.29):
    m = bpy.data.materials.new(str(rgb))
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs[0].default_value = (*rgb, 1)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    return m


steel = mat((0.43, 0.53, 0.63), 0.84)
dark = mat((0.047, 0.066, 0.093))
rubber = mat((0.016, 0.019, 0.025), 0.06, 0.62)
red = mat((0.84, 0.042, 0.018), 0.44)
orange = mat((1, 0.32, 0.022))
brass = mat((0.66, 0.3, 0.12), 0.83)
cyan = mat((0.024, 0.48, 0.68))
board = mat((0.018, 0.19, 0.145), 0.28)
white = mat((0.84, 0.89, 0.98))
back = mat((0.024, 0.036, 0.059), 0.06, 0.65)
X = (0, pi / 2, 0)
Y = (pi / 2, 0, 0)
Z = (0, 0, 0)


def finish(m, b=0, rot=Z):
    o = bpy.context.object
    o.data.materials.append(m)
    o.rotation_euler = rot
    if b:
        mod = o.modifiers.new("Machined edges", "BEVEL")
        mod.width = b
        mod.segments = 3
        o.modifiers.new("Shading", "WEIGHTED_NORMAL")
    return o


def box(m, p, d, b=0.028, rot=Z):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    bpy.context.object.dimensions = d
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(m, min(b, min(d) * 0.4), rot)


def disc(m, p, r, h, rot=Z, n=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=p)
    return finish(m, min(0.012, h * 0.15, r * 0.12), rot)


def ring(m, p, r, t, rot=Z):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, location=p, major_segments=72, minor_segments=12)
    bpy.ops.object.shade_smooth()
    return finish(m, 0, rot)


def pipe(m, pts, r, soft=False):
    cu = bpy.data.curves.new("Profile", "CURVE")
    cu.dimensions = "3D"
    cu.resolution_u = 8
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER" if soft else "POLY")
    if soft:
        sp.bezier_points.add(len(pts) - 1)
        for b, p in zip(sp.bezier_points, pts):
            b.co = p
            b.handle_left_type = "AUTO"
            b.handle_right_type = "AUTO"
    else:
        sp.points.add(len(pts) - 1)
        for b, p in zip(sp.points, pts):
            b.co = (*p, 1)
    o = bpy.data.objects.new("Pipe", cu)
    scene.collection.objects.link(o)
    cu.materials.append(m)


def angles(n):
    return [i * 2 * pi / n for i in range(n)]


def stud(p):
    disc(steel, p, 0.038, 0.035, Z, 6)


def gear(x, y, z, r, n):
    disc(steel, (x, y, z), r, 0.16, X)
    disc(dark, (x, y, z), r * 0.76, 0.168, X)
    for a in angles(n):
        box(steel, (x, y + cos(a) * r, z + sin(a) * r), (0.16, 0.077, 0.059), 0.006, (a, 0, 0))
    for a in angles(6):
        box(steel, (x, y + cos(a) * r * 0.45, z + sin(a) * r * 0.45), (0.18, r * 0.7, 0.045), 0.006, (a, 0, 0))
    disc(brass, (x, y, z), r * 0.39, 0.207, X)


def engine():
    box(dark, (0, 0, 0.72), (2, 0.82, 0.82), 0.1)
    for s in [-1, 1]:
        for x in [-0.62, 0, 0.62]:
            disc(steel, (x, s * 0.46, 1.04), 0.312, 1, (-s * 0.65, 0, 0))
            pipe(
                brass,
                [
                    (x, s * 0.64, 1.21),
                    (x, s * 1, 0.83),
                    (x + 0.12, s * 1, 0.55),
                    (1.2, s * 0.77, 0.5),
                    (1.46, s * 0.36, 0.82),
                ],
                0.079,
                True,
            )
            disc(dark, (x, s * 0.57, 1.44), 0.215, 0.41)
        box(red, (0, s * 0.74, 1.44), (2.09, 0.58, 0.23), 0.076, (-s * 0.65, 0, 0))
        for x in [-0.86, -0.31, 0.31, 0.86]:
            stud((x, s * 0.63, 1.617))
        for z in [0.43, 0.58, 0.73]:
            box(dark, (0, s * 0.437, z), (1.94, 0.065, 0.053))
    box(dark, (-0.06, 0, 1.72), (1.94, 0.69, 0.45), 0.18)
    for x in [-0.68, -0.57, 0.39, 0.5]:
        box(steel, (x, 0, 1.73), (0.054, 0.71, 0.46))
    pipe(steel, [(0.85, 0, 1.7), (1.35, 0, 1.63), (1.54, 0, 1.17)], 0.157, True)
    ring(steel, (1.56, 0, 0.95), 0.326, 0.146, X)
    disc(dark, (1.63, 0, 0.95), 0.234, 0.19, X)
    for a in angles(13):
        box(steel, (1.74, 0.125 * cos(a), 0.95 + 0.125 * sin(a)), (0.055, 0.218, 0.019), 0.004, (a + 0.38, 0, 0))
    disc(brass, (1.77, 0, 0.95), 0.065, 0.08, X)


def drive():
    for y in [-0.39, 0.39]:
        disc(dark, (0, y, 0.65), 0.098, 3.56, X)
        for i in range(8):
            x = -1.29 + i * 0.326
            r = 0.207 + i * 0.043 if y < 0 else 0.523 - i * 0.043
            gear(x, y, 0.65, r, round(r * 45))
        for x in (-1.58, 1.63):
            disc(steel, (x, y, 0.65), 0.174, 0.15, X)
        for i in range(4):
            ring(brass, (-1.134 + i * 0.652, y, 0.65), 0.138, 0.026, X)
    gear(1.39, -0.39, 0.65, 0.59, 34)


def brakes():
    disc(dark, (0, 0, 1.16), 1.1, 0.33, Y, 96)
    for j in range(3):
        for a in angles(46):
            disc(rubber, ((0.89 + j * 0.066) * cos(a), -0.169, 1.16 + (0.89 + j * 0.066) * sin(a)), 0.021, 0.012, Y, 8)
    for r in [0.59, 0.671, 1.081]:
        ring(steel, (0, -0.16, 1.16), r, 0.009, Y)
    disc(steel, (0, -0.196, 1.16), 0.57, 0.129, Y)
    for a in angles(12):
        disc(brass, (0.48 * cos(a), -0.293, 1.16 + 0.48 * sin(a)), 0.049, 0.076, Y, 6)
    disc(dark, (0, -0.35, 1.16), 0.313, 0.22, Y)
    disc(steel, (0, -0.485, 1.16), 0.2, 0.131, Y, 6)
    disc(rubber, (0, -0.56, 1.16), 0.115, 0.03, Y)
    for s in [-1, 1]:
        box(steel, (0.887, s * 0.205, 1.16), (0.426, 0.077, 0.886))
        box(red, (0.879, s * 0.335, 1.16), (0.54, 0.245, 1.06), 0.105)
        for z in [0.843, 1.16, 1.477]:
            disc(brass, (0.874, s * 0.455, z), 0.142, 0.079, Y)
            disc(dark, (0.874, s * 0.502, z), 0.08, 0.026, Y, 8)
    for z in [0.88, 1.44]:
        box(red, (1.206, 0, z), (0.23, 0.792, 0.235), 0.063)
    pipe(steel, [(1.17, 0.38, 0.92), (1.43, 0.38, 0.846), (1.47, 0.38, 1.56), (1.12, 0.38, 1.57)], 0.036, True)


def arms():
    for z in [0.43, 1.21]:
        for y in [-0.75, 0.75]:
            pipe(dark, [(-1.39, y, z), (0.92, 0, z)], 0.087)
            disc(steel, (-1.39, y, z), 0.114, 0.27)
            stud((-1.39, y, z + 0.14))
        disc(brass, (0.91, 0, z), 0.122, 0.19)
    box(steel, (1, 0, 0.81), (0.29, 0.39, 1), 0.095)
    for x, r, h, m in [(1.25, 0.435, 0.12, dark), (1.38, 0.29, 0.162, steel), (1.57, 0.157, 0.25, brass)]:
        disc(m, (x, 0, 0.81), r, h, X)
    for a in angles(8):
        disc(steel, (1.336, 0.366 * cos(a), 0.81 + 0.366 * sin(a)), 0.039, 0.058, X, 6)
    pipe(cyan, [(0.87, 0, 0.435), (-0.85, 0, 1.76)], 0.057)
    pipe(steel, [(-1.22, -0.5, 0.869), (1, -0.28, 0.81)], 0.04)
    box(dark, (-0.95, 0, 1.67), (0.31, 0.187, 0.37), 0.05, (0, 0.57, 0))
    disc(steel, (-1.433, 0, 1.58), 0.09, 0.8, X)
    pipe(red, [(-1.79 + i * 0.005, 0.158 * cos(i * 0.42), 1.58 + 0.158 * sin(i * 0.42)) for i in range(142)], 0.025)


def cooling():
    for x in [-1.28, 1.28]:
        box(steel, (x, 0, 0.97), (0.24, 0.39, 1.86), 0.09)
        for z in [0.284, 1.609]:
            disc(brass, (x, 0, z), 0.153, 0.7, Y)
            ring(steel, (x, -0.37, z), 0.127, 0.024, Y)
            disc(dark, (x, -0.36, z), 0.102, 0.061, Y)
    for z in [0.092, 1.851]:
        box(dark, (0, 0, z), (2.64, 0.378, 0.116))
    for i in range(32):
        box(steel, (0, 0, 0.183 + i * 0.051), (2.342, 0.292, 0.024), 0.003)
    for i in range(65):
        box(dark, (-1.123 + i * 0.035, -0.124, 0.974), (0.012, 0.045, 1.659), 0.001)
    pipe(cyan, [(-1.28, -0.33, 0.284), (-1.306, -0.62, 0.28), (-0.85, -0.76, 0.36), (-0.48, -0.76, 0.361)], 0.095, True)
    pipe(red, [(1.28, -0.33, 1.609), (1.34, -0.61, 1.61), (1.735, -0.73, 1.405), (1.862, -0.69, 1.149)], 0.1, True)


def energy():
    box(dark, (0, 0, 0.14), (3, 1.75, 0.22))
    for i in range(3):
        for j in range(2):
            x = -0.96 + i * 0.96
            y = -0.41 + j * 0.82
            box(steel, (x, y, 0.511), (0.91, 0.773, 0.538))
            for k in range(10):
                box(dark, (x - 0.397 + 0.088 * k, y, 0.761), (0.078, 0.716, 0.089), 0.008)
                for s in [-1, 1]:
                    disc(brass, (x - 0.397 + 0.088 * k, y + s * 0.235, 0.811), 0.026, 0.032)
            for s in [-1, 1]:
                box(brass, (x, y + s * 0.235, 0.841), (0.862, 0.08, 0.025))
    for x in [-1.09, -0.9]:
        pipe(orange, [(x, -0.17, 0.86), (x, -0.86, 1.01), (x, -1.169, 0.52), (x + 0.598, -1.177, 0.476)], 0.062, True)
    box(dark, (0.16, -1.193, 0.51), (1.14, 0.48, 0.45))
    for i in range(13):
        box(steel, (-0.324 + i * 0.081, -1.19, 0.73), (0.03, 0.421, 0.12))


def electronics():
    box(steel, (0, 0, 0.398), (2.863, 1.82, 0.63), 0.076)
    box(board, (0, 0, 0.738), (2.74, 1.731, 0.08))
    for i in range(15):
        y = -0.667 + i * 0.09
        pipe(brass, [(-1.28, y, 0.784), (-0.72, y, 0.784), (-0.4, y * 0.5, 0.784), (0.89, y * 0.5, 0.784)], 0.008)
    for x, y, d in [(-0.57, 0, 0.62), (0.39, 0, 0.43), (0.97, 0.24, 0.352), (0.97, -0.3, 0.352)]:
        box(rubber, (x, y, 0.824), (d, d, 0.103))
        for s in [-1, 1]:
            for i in range(9):
                box(steel, (x + s * d * 0.52, y + d * (i - 4) / 11, 0.809), (0.067, 0.017, 0.042), 0.002)
    for x in [-1.15, -0.89, -0.63, -0.37, -0.11, 0.15, 0.41]:
        for s in [-1, 1]:
            disc(dark, (x, s * 0.652, 0.882), 0.092, 0.193)
            disc(steel, (x, s * 0.652, 0.986), 0.083, 0.022)
    for x in [-0.96, -0.32, 0.32, 0.96]:
        disc(dark, (x, -1.02, 0.423), 0.248, 0.416, Y)
        ring(red, (x, -1.237, 0.423), 0.197, 0.031, Y)
        for a in angles(8):
            disc(brass, (x + 0.119 * cos(a), -1.25, 0.423 + 0.119 * sin(a)), 0.021, 0.082, Y, 8)
    for x in [-1.26, 1.26]:
        for y in [-0.76, 0.76]:
            stud((x, y, 0.794))


def rubber_wheel():
    ring(rubber, (0, 0, 1.223), 0.923, 0.295, Y)
    disc(rubber, (0, 0, 1.223), 1.21, 0.48, Y, 96)
    for y in [-0.25, 0.25]:
        ring(red, (0, y, 1.223), 1.053, 0.029, Y)
    disc(dark, (0, -0.265, 1.223), 0.79, 0.16, Y)
    for a in angles(12):
        box(steel, (0.466 * cos(a), -0.363, 1.223 + 0.466 * sin(a)), (0.636, 0.067, 0.075), 0.023, (0, -a - 0.14, 0))
    ring(steel, (0, -0.382, 1.223), 0.756, 0.033, Y)
    disc(dark, (0, -0.387, 1.223), 0.244, 0.179, Y)
    disc(brass, (0, -0.491, 1.223), 0.176, 0.105, Y, 6)
    disc(rubber, (0, -0.554, 1.223), 0.095, 0.028, Y)
    box(cyan, (0.687, -0.457, 1.337), (0.14, 0.092, 0.29))


def aero():
    for j in range(4):
        verts = []
        faces = []
        for i in range(51):
            x = (i / 25 - 1) * 2.14
            for u in [0, 0.25, 0.65, 1]:
                verts.append(
                    (x, j * 0.29 + u * 0.37 + 0.16 * x * x / 4, 0.119 + j * 0.115 + u * u * 0.129 + 0.076 * cos(4 * x))
                )
            if i:
                for k in range(3):
                    a = 4 * i + k
                    faces.append((a - 4, a - 3, a + 1, a))
        mesh = bpy.data.meshes.new("Foil")
        mesh.from_pydata(verts, [], faces)
        o = bpy.data.objects.new("Foil", mesh)
        scene.collection.objects.link(o)
        o.data.materials.append(red if j == 3 else dark)
        mod = o.modifiers.new("Thickness", "SOLIDIFY")
        mod.thickness = 0.044
    for s in [-1, 1]:
        box(red, (2.124 * s, 0.812, 0.428), (0.072, 1.446, 0.758))
        for j in [0.45, 1.66]:
            box(steel, (s * j, 0.673, 0.353), (0.032, 0.066, 0.43), 0.009, (-0.35, 0, 0))
    box(white, (0, 0.743, 0.546), (0.427, 1.597, 0.347), 0.139, (0.16, 0, 0))
    box(red, (0, 0.658, 0.712), (0.124, 1.548, 0.029), 0.008, (0.16, 0, 0))


def cell():
    # Open tub with a stepped upper rim and a front bulkhead.
    for s in [-1, 1]:
        pipe(
            dark,
            [(-1.78, s * 0.316, 0.695), (-0.628, s * 0.528, 0.641), (0.956, s * 0.574, 0.76), (1.47, s * 0.443, 1.371)],
            0.138,
            True,
        )
        box(dark, (0.243, s * 0.496, 0.435), (2.47, 0.192, 0.66), 0.081)
        box(steel, (-0.61, s * 0.516, 0.573), (0.063, 0.253, 0.596))
        pipe(
            red,
            [(-1.78, s * 0.299, 0.732), (-0.625, s * 0.54, 0.727), (0.954, s * 0.573, 0.818), (1.47, s * 0.443, 1.446)],
            0.034,
            True,
        )
        pipe(dark, [(-1.78, s * 0.312, 0.34), (-0.96, s * 0.452, 0.374)], 0.165)
    box(dark, (0, 0, 0.155), (3.526, 1.07, 0.229), 0.106)
    box(dark, (1.439, 0, 0.842), (0.557, 1.095, 1.516), 0.19)
    box(rubber, (0.875, 0, 0.713), (0.238, 0.77, 0.923), 0.114, (0, -0.35, 0))
    box(steel, (-1.773, 0, 0.465), (0.107, 0.747, 0.698))
    for z in [0.299, 0.646]:
        for y in [-0.176, 0.176]:
            disc(dark, (-1.84, y, z), 0.107, 0.076, X)


def safety():
    for s in [-1, 1]:
        pipe(
            dark,
            [(-1.285, 0, 1.337), (-1.05, s * 0.592, 1.344), (-0.236, s * 0.91, 1.124), (1.103, s * 0.926, 0.502)],
            0.086,
            True,
        )
        box(steel, (1.121, s * 0.93, 0.469), (0.572, 0.29, 0.152))
        for x in [0.954, 1.279]:
            stud((x, s * 0.93, 0.567))
        pipe(steel, [(-1.392, 0, 0.23), (-1.442, s * 1.04, 0.279), (1.24, 1.1 * s, 0.289)], 0.082, True)
    pipe(dark, [(-1.285, 0, 1.337), (-1.073, 0, 0.227)], 0.094)
    box(red, (-1.08, 0, 0.24), (0.413, 0.391, 0.196))
    for x in [-1.19, -0.976]:
        for y in [-0.125, 0.125]:
            stud((x, y, 0.352))


def orient(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


for slug, fn, view in [
    ("engine", engine, (5, -7, 3)),
    ("brakes", brakes, (4, -8, 3)),
    ("drive", drive, (5, -6, 4)),
    ("arms", arms, (5, -7, 4)),
    ("energy", energy, (3, -6, 5)),
    ("electronics", electronics, (3, -6, 5)),
    ("cooling", cooling, (3, -7, 3)),
    ("rubber", rubber_wheel, (5, -7, 3)),
    ("cell", cell, (-5, -7, 5)),
    ("aero", aero, (4, -7, 4)),
    ("safety", safety, (-4, -7, 4)),
]:
    file = out / (slug + ".webp")
    if file.exists():
        continue
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    fn()
    bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(c) for o in scene.objects for c in o.bound_box]
    bpy.ops.object.camera_add(location=view)
    cam = bpy.context.object
    scene.camera = cam
    cam.data.type = "ORTHO"
    orient(cam, (0, 0, 0))
    inv = cam.rotation_euler.to_matrix().transposed()
    bounds = [inv @ v for v in corners]
    lo = Vector([min(v[i] for v in bounds) for i in range(3)])
    hi = Vector([max(v[i] for v in bounds) for i in range(3)])
    cam.location += inv.transposed() @ ((lo + hi) / 2)
    cam.data.ortho_scale = max(hi.x - lo.x, (hi.y - lo.y) * 16 / 9) * 1.078
    box(back, (0, 0, -0.19), (65, 65, 0.2))
    for pos, w, color, size in [
        ((-2, -4, 6), 550, (1, 0.91, 0.82), 4),
        ((2, 4, 5), 920, (0.68, 0.85, 1), 3),
        ((6, -1, 2), 430, (1, 0.92, 0.87), 2),
        ((-4, 1, 1), 205, (0.38, 0.69, 1), 2),
    ]:
        bpy.ops.object.light_add(type="AREA", location=pos)
        o = bpy.context.object
        o.data.energy = w
        o.data.color = color
        o.data.shape = "DISK"
        o.data.size = size
        orient(o, (0, 0, 0.6))
    scene.render.filepath = str(file)
    bpy.ops.render.render(write_still=True)
