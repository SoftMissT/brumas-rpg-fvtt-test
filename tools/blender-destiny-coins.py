"""
Brumas RPG — Moedas do Destino 3D (Blender 5.x, no add-ons needed).

Builds the Chaos (obsidian + violet glow skull) and Inspiration (golden + lightning) coins,
animates a full 360 degree flip, saves the source .blend and renders transparent PNG frames
that are later assembled into CSS sprite sheets by `tools/assemble-coin-sprites.py`.

Run headless:
  blender.exe --background --python tools/blender-destiny-coins.py -- \
      --out C:/temp/coin-frames --blend assets/coins/brumas-destiny-coins.blend
"""
import math
import os
import sys

import bpy
from mathutils import Vector

# -------------------------------------------- #
#  CLI args                                    #
# -------------------------------------------- #
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if name in argv:
        index = argv.index(name)
        return argv[index + 1] if index + 1 < len(argv) else default
    return default


OUT_DIR = os.path.abspath(arg("--out", "coin-frames"))
BLEND_PATH = os.path.abspath(arg("--blend", "brumas-destiny-coins.blend"))
FRAME_COUNT = int(os.environ.get("COIN_FRAME_LIMIT", "20"))
RES = int(arg("--res", "192"))
SAMPLES = int(arg("--samples", "24"))

# -------------------------------------------- #
#  Scene reset                                 #
# -------------------------------------------- #
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = RES
scene.render.resolution_y = RES
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "None"
scene.frame_start = 1
scene.frame_end = 20

world = bpy.data.worlds.new("CoinWorld")
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.05, 0.04, 0.07, 1.0)
bg.inputs[1].default_value = 0.2
scene.world = world


# -------------------------------------------- #
#  Helpers                                     #
# -------------------------------------------- #
def make_material(name, base, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        for key in ("Emission Color", "Emission"):
            if key in bsdf.inputs:
                bsdf.inputs[key].default_value = (*emission, 1.0)
                break
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    mat.diffuse_color = (*base, 1.0)
    return mat


def assign(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)


def smooth(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_bevel(obj, width=0.03, segments=3):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(35)
    return mod


def add_weighted_normal(obj):
    mod = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    return mod


def parent(obj, root):
    obj.parent = root
    return obj


def add_uv_sphere(name, location, radius, scale, material, root, segments=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    smooth(obj)
    assign(obj, material)
    parent(obj, root)
    return obj


def add_cube(name, location, scale, material, root, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    if bevel:
        add_bevel(obj, bevel, 3)
    smooth(obj)
    add_weighted_normal(obj)
    assign(obj, material)
    parent(obj, root)
    return obj


def add_torus(name, location, major, minor, material, root, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major,
        minor_radius=minor,
        major_segments=72,
        minor_segments=12,
        location=location,
        rotation=rotation,
    )
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, material)
    parent(obj, root)
    return obj


def add_cylinder(name, radius, depth, material, root):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=depth, end_fill_type="NGON", location=(0, 0, 0))
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    add_bevel(obj, 0.035, 4)
    add_weighted_normal(obj)
    assign(obj, material)
    parent(obj, root)
    return obj


def add_polygon_extrusion(name, points, thickness, z_center, material, root):
    verts = [(x, y, z_center) for x, y in points]
    count = len(points)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [list(range(count))])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    solid = obj.modifiers.new("Solidify", "SOLIDIFY")
    solid.thickness = thickness
    solid.offset = 0.0
    assign(obj, material)
    parent(obj, root)
    return obj


# -------------------------------------------- #
#  Materials                                   #
# -------------------------------------------- #
M = {
    "chaos_body": make_material("Chaos Obsidian", (0.045, 0.022, 0.085), metallic=0.9, roughness=0.26),
    "chaos_rim": make_material("Chaos Violet Rim", (0.55, 0.14, 0.82), metallic=1.0, roughness=0.24, emission=(0.6, 0.12, 1.0), emission_strength=1.0),
    "chaos_inner": make_material("Chaos Violet Inner", (0.38, 0.09, 0.58), metallic=1.0, roughness=0.3, emission=(0.55, 0.12, 0.85), emission_strength=0.5),
    "chaos_bone": make_material("Chaos Bone Metal", (0.62, 0.58, 0.74), metallic=0.4, roughness=0.34),
    "chaos_dark": make_material("Chaos Dark", (0.015, 0.008, 0.03), metallic=0.3, roughness=0.5),
    "chaos_glow": make_material("Chaos Ember", (1.0, 0.12, 0.32), metallic=0.0, roughness=0.4, emission=(1.0, 0.1, 0.32), emission_strength=7.0),
    "insp_body": make_material("Inspiration Gold", (0.74, 0.53, 0.14), metallic=1.0, roughness=0.22),
    "insp_rim": make_material("Inspiration Bright Rim", (1.0, 0.78, 0.32), metallic=1.0, roughness=0.24, emission=(1.0, 0.7, 0.22), emission_strength=0.7),
    "insp_inner": make_material("Inspiration Inner", (0.95, 0.72, 0.28), metallic=1.0, roughness=0.3, emission=(1.0, 0.68, 0.2), emission_strength=0.35),
    "insp_bolt": make_material("Inspiration Bolt", (1.0, 0.9, 0.55), metallic=0.2, roughness=0.3, emission=(1.0, 0.84, 0.4), emission_strength=3.2),
}


# -------------------------------------------- #
#  Coins                                       #
# -------------------------------------------- #
def build_coin(kind):
    root = bpy.data.objects.new(f"{kind.title()}Coin", None)
    bpy.context.collection.objects.link(root)

    if kind == "chaos":
        body_mat, rim_mat, inner_mat = M["chaos_body"], M["chaos_rim"], M["chaos_inner"]
        emblem_mat, glow_mat = M["chaos_bone"], M["chaos_glow"]
    else:
        body_mat, rim_mat, inner_mat = M["insp_body"], M["insp_rim"], M["insp_inner"]
        emblem_mat, glow_mat = M["insp_bolt"], M["insp_bolt"]

    add_cylinder(f"{kind}_body", 1.0, 0.14, body_mat, root)
    for side in (1, -1):
        add_torus(f"{kind}_rim_{side}", (0, 0, side * 0.072), 0.9, 0.048, rim_mat, root)
        add_torus(f"{kind}_inner_{side}", (0, 0, side * 0.075), 0.76, 0.017, inner_mat, root)

    if kind == "chaos":
        # Stylized skull on both faces (front = +Z, back = -Z).
        for side in (1, -1):
            z = side
            add_uv_sphere(f"chaos_cranium_{side}", (0, 0.1, z * 0.14), 0.4, (1.0, 0.88, 0.42), emblem_mat, root)
            add_cube(f"chaos_jaw_{side}", (0, -0.22, z * 0.13), (0.36, 0.26, 0.13), emblem_mat, root, bevel=0.055)
            add_cube(f"chaos_cheekL_{side}", (-0.2, -0.05, z * 0.15), (0.14, 0.18, 0.12), emblem_mat, root, bevel=0.04)
            add_cube(f"chaos_cheekR_{side}", (0.2, -0.05, z * 0.15), (0.14, 0.18, 0.12), emblem_mat, root, bevel=0.04)
            for x in (-0.15, -0.05, 0.05, 0.15):
                add_cube(f"chaos_tooth_{side}_{x}", (x, -0.275, z * 0.27), (0.032, 0.13, 0.07), M["chaos_dark"], root, bevel=0.008)
            for x in (-0.15, 0.15):
                eye = add_uv_sphere(f"chaos_eye_{side}_{x}", (x, 0.13, z * 0.29), 0.105, (1.0, 0.86, 0.32), glow_mat, root, 24, 12)
                eye.rotation_euler = (0, 0, math.radians(-16 if x < 0 else 16))
            add_cube(f"chaos_nose_{side}", (0, -0.07, z * 0.31), (0.075, 0.09, 0.05), M["chaos_dark"], root, bevel=0.015)
    else:
        bolt = [
            (0.12, 0.6), (-0.32, 0.04), (-0.08, 0.04), (-0.2, -0.6),
            (0.32, -0.02), (0.07, -0.02), (0.3, 0.6),
        ]
        for side in (1, -1):
            add_polygon_extrusion(f"insp_bolt_{side}", bolt, 0.1, side * 0.115, emblem_mat, root)
        # Small guiding studs around the bolt.
        for index in range(8):
            angle = math.tau * index / 8
            add_uv_sphere(
                f"insp_stud_{index}",
                (0.58 * math.cos(angle), 0.58 * math.sin(angle), 0.08),
                0.05,
                (1, 1, 0.45),
                inner_mat,
                root,
                16,
                8,
            )
            add_uv_sphere(
                f"insp_stud_back_{index}",
                (0.58 * math.cos(angle), 0.58 * math.sin(angle), -0.08),
                0.05,
                (1, 1, 0.45),
                inner_mat,
                root,
                16,
                8,
            )
    return root


chaos = build_coin("chaos")
inspiration = build_coin("inspiration")

# Animate the flip around X with a subtle secondary wobble so both faces show nicely.
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
for root in (chaos, inspiration):
    for frame in range(1, 21):
        angle = math.tau * (frame - 1) / 20
        root.rotation_euler = (angle, 0.2 * math.sin(angle), 0.06 * math.sin(angle * 0.5))
        root.keyframe_insert(data_path="rotation_euler", frame=frame)


# -------------------------------------------- #
#  Camera & lights                             #
# -------------------------------------------- #
cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 68
cam = bpy.data.objects.new("Camera", cam_data)
bpy.context.collection.objects.link(cam)
cam.location = (0.0, -1.25, 4.25)
target = Vector((0.0, 0.0, 0.0))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam


def add_area(name, location, target_point, energy, size, color):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target_point) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    return obj


lights = [
    add_area("KeyLight", (2.6, -2.4, 4.2), (0, 0, 0), 170, 3.2, (1.0, 0.92, 0.82)),
    add_area("CoolFill", (-3.2, -1.6, 2.6), (0, 0, 0), 95, 4.0, (0.62, 0.55, 1.0)),
    add_area("WarmRim", (1.8, 3.0, 1.6), (0, 0, 0), 120, 2.6, (1.0, 0.72, 0.38)),
    add_area("TopGlow", (0, 0.4, 5.2), (0, 0, 0), 65, 3.5, (1.0, 1.0, 1.0)),
]


# -------------------------------------------- #
#  Save .blend and render frames               #
# -------------------------------------------- #
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)

for kind, root in (("chaos", chaos), ("inspiration", inspiration)):
    for candidate, visible in ((chaos, kind == "chaos"), (inspiration, kind == "inspiration")):
        candidate.hide_render = not visible
        for child in candidate.children_recursive:
            child.hide_render = not visible
    out_folder = os.path.join(OUT_DIR, kind)
    os.makedirs(out_folder, exist_ok=True)
    for frame in range(1, FRAME_COUNT + 1):
        scene.frame_set(frame)
        scene.render.filepath = os.path.join(out_folder, f"frame_{frame - 1:02d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[coins] rendered {kind} frame {frame}/{FRAME_COUNT}")

print("[coins] done")
