"""
Brumas RPG - Cartas de Ações Extras 3D em Relevo (Blender 5.x, no add-ons needed).

Builds a physical beveled obsidian + brushed-gold tarot card for each of the 5 Talents
(combat, movement, survival, social, occult) using the official card-back artwork in
assets/cards/back-<talent>.jpg with true 3D bump relief, foil clearcoat, selective
emission on luminous motifs, and a sweeping studio rim light over a seamless 20-frame loop.

Run headless:
  F:/Blender/blender.exe --background --python tools/blender-extra-cards.py -- \
      --assets assets/cards --out <temp_frames_dir> --blend assets/cards/brumas-extra-cards.blend
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if name in argv:
        idx = argv.index(name)
        return argv[idx + 1] if idx + 1 < len(argv) else default
    return default


ASSETS_DIR = os.path.abspath(arg("--assets", "assets/cards"))
OUT_DIR = os.path.abspath(arg("--out", "card-frames"))
BLEND_PATH = os.path.abspath(arg("--blend", "assets/cards/brumas-extra-cards.blend"))
FRAME_COUNT = int(arg("--frames", "20"))
RES_X = int(arg("--resx", "220"))
RES_Y = int(arg("--resy", "320"))
SAMPLES = int(arg("--samples", "16"))

TALENT_ACCENTS = {
    "combat": (1.0, 0.28, 0.36),
    "movement": (0.28, 0.78, 1.0),
    "survival": (0.28, 0.92, 0.56),
    "social": (1.0, 0.45, 0.68),
    "occult": (0.74, 0.28, 1.0),
}

# -------------------------------------------- #
#  Scene setup (Cycles + GPU if available)     #
# -------------------------------------------- #
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2

# Try enabling CUDA/OPTIX GPU for fast rendering; fall back cleanly to CPU.
gpu_enabled = False
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for device_type in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = device_type
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == device_type]
            if gpus:
                for d in prefs.devices:
                    d.use = (d.type == device_type)
                scene.cycles.device = "GPU"
                gpu_enabled = True
                print(f"[cards-3d] Cycles GPU enabled ({device_type}: {gpus[0].name})")
                break
        except Exception:
            pass
except Exception:
    pass
if not gpu_enabled:
    scene.cycles.device = "CPU"
    print("[cards-3d] Cycles CPU mode")

scene.render.resolution_x = RES_X
scene.render.resolution_y = RES_Y
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = -0.15
scene.frame_start = 1
scene.frame_end = FRAME_COUNT

world = bpy.data.worlds.new("CardWorld")
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.04, 0.03, 0.06, 1.0)
bg.inputs[1].default_value = 0.18
scene.world = world


# -------------------------------------------- #
#  Materials                                   #
# -------------------------------------------- #
def make_rim_material():
    mat = bpy.data.materials.new("CardGoldRim")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.88, 0.72, 0.36, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.92
    bsdf.inputs["Roughness"].default_value = 0.24
    return mat


def make_back_slate_material():
    mat = bpy.data.materials.new("CardObsidianBack")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.04, 0.035, 0.06, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.25
    bsdf.inputs["Roughness"].default_value = 0.35
    return mat


def make_artwork_material(talent, img_path):
    mat = bpy.data.materials.new(f"CardArt_{talent}")
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")

    tex = nodes.new("ShaderNodeTexImage")
    tex.location = (-680, 120)
    tex.extension = "EXTEND"
    tex.image = bpy.data.images.load(img_path)
    tex.image.pack()

    # Color directly to Base Color (velvet-matte tarot finish so artwork stays 100% crisp)
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 0.04
    bsdf.inputs["Roughness"].default_value = 0.52
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.22
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.12
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.28

    # Luminance -> 3D physical Bump relief (embossed art lines & symbols)
    bw = nodes.new("ShaderNodeRGBToBW")
    bw.location = (-400, -140)
    links.new(tex.outputs["Color"], bw.inputs["Color"])

    bump = nodes.new("ShaderNodeBump")
    bump.location = (-180, -140)
    bump.inputs["Strength"].default_value = 0.42
    bump.inputs["Distance"].default_value = 0.014
    links.new(bw.outputs["Val"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Subtle selective emission on bright glowing motifs (sun, moon, campfire, d12 sigil)
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (-400, 260)
    ramp.color_ramp.elements[0].position = 0.78
    ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp.color_ramp.elements[1].position = 0.98
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    links.new(bw.outputs["Val"], ramp.inputs["Fac"])

    mix_em = nodes.new("ShaderNodeMix")
    mix_em.data_type = "RGBA"
    mix_em.blend_type = "MULTIPLY"
    mix_em.location = (-160, 260)
    mix_em.inputs["Factor"].default_value = 1.0
    links.new(tex.outputs["Color"], mix_em.inputs[6])
    links.new(ramp.outputs["Color"], mix_em.inputs[7])

    if "Emission Color" in bsdf.inputs:
        links.new(mix_em.outputs[2], bsdf.inputs["Emission Color"])
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = 0.35

    return mat


# -------------------------------------------- #
#  Card Geometry                               #
# -------------------------------------------- #
CARD_W = 1.312
CARD_H = 2.000
CARD_D = 0.068

root = bpy.data.objects.new("CardRoot", None)
bpy.context.collection.objects.link(root)

# Machined beveled gold/obsidian body
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
body = bpy.context.object
body.name = "CardBody"
body.scale = (CARD_W + 0.06, CARD_D, CARD_H + 0.06)
bpy.ops.object.transform_apply(scale=True)
bevel = body.modifiers.new("Bevel", "BEVEL")
bevel.width = 0.022
bevel.segments = 4
bevel.limit_method = "ANGLE"
for p in body.data.polygons:
    p.use_smooth = True
body.data.materials.append(make_rim_material())
body.parent = root

# Recessed artwork front plate (exact UV 0..1 plane facing -Y toward camera)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, -(CARD_D * 0.5 + 0.002), 0), rotation=(math.radians(90), 0, 0))
art_plane = bpy.context.object
art_plane.name = "CardArtPlate"
art_plane.scale = (CARD_W, CARD_H, 1.0)
bpy.ops.object.transform_apply(scale=True)
art_plane.parent = root

# Dark obsidian back plate
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, (CARD_D * 0.5 + 0.002), 0), rotation=(math.radians(-90), 0, 0))
back_plane = bpy.context.object
back_plane.name = "CardBackPlate"
back_plane.scale = (CARD_W, CARD_H, 1.0)
bpy.ops.object.transform_apply(scale=True)
back_plane.data.materials.append(make_back_slate_material())
back_plane.parent = root

# -------------------------------------------- #
#  Camera & 3-point + Sweeping Studio Lighting #
# -------------------------------------------- #
cam_data = bpy.data.cameras.new("CardCam")
cam_data.lens = 58
cam = bpy.data.objects.new("CardCam", cam_data)
bpy.context.collection.objects.link(cam)
cam.location = Vector((0.0, -4.45, 0.0))
cam.rotation_euler = (math.radians(90), 0.0, 0.0)
scene.camera = cam


def add_area_light(name, loc, rot_deg, energy, size, color):
    ldata = bpy.data.lights.new(name, type="AREA")
    ldata.energy = energy
    ldata.size = size
    ldata.color = color
    lobj = bpy.data.objects.new(name, ldata)
    bpy.context.collection.objects.link(lobj)
    lobj.location = Vector(loc)
    lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return lobj


# Soft balanced front fill (preserves full artwork contrast without white glare)
add_area_light("KeyFill", (-1.6, -3.8, 1.4), (68, 0, -22), 28, 3.2, (1.0, 0.96, 0.90))
# Gentle angled specular rim sweep (catches gold bevel & embossed relief without washing out the art)
sweep_light = add_area_light("SpecSweep", (0.0, -2.6, 2.2), (48, 0, 0), 18, 0.7, (1.0, 0.95, 0.85))
# Subtle talent-colored edge rim light
rim_light = add_area_light("TalentRim", (2.4, -1.8, -0.8), (105, 0, 52), 30, 1.8, (1.0, 0.5, 0.5))

# -------------------------------------------- #
#  Render all 5 Talents                        #
# -------------------------------------------- #
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)

materials = {}
for talent in TALENT_ACCENTS:
    img_path = os.path.join(ASSETS_DIR, f"back-{talent}.jpg")
    if not os.path.isfile(img_path):
        raise FileNotFoundError(f"Missing official card-back artwork: {img_path}")
    materials[talent] = make_artwork_material(talent, img_path)

for talent, accent in TALENT_ACCENTS.items():
    art_plane.data.materials.clear()
    art_plane.data.materials.append(materials[talent])
    rim_light.data.color = accent

    talent_dir = os.path.join(OUT_DIR, talent)
    os.makedirs(talent_dir, exist_ok=True)

    for idx in range(FRAME_COUNT):
        t = (idx / FRAME_COUNT) * 2.0 * math.pi
        root.rotation_euler = (
            math.radians(6.5 * math.cos(t)),
            math.radians(2.0 * math.sin(2.0 * t)),
            math.radians(15.0 * math.sin(t)),
        )
        root.location = Vector((0.0, 0.0, 0.045 * math.sin(2.0 * t)))
        sweep_light.location = Vector((2.6 * math.sin(t), -2.5, 2.1 + 0.4 * math.cos(t)))
        sweep_light.rotation_euler = (
            math.radians(48 - 10 * math.cos(t)),
            0.0,
            math.radians(38 * math.sin(t)),
        )

        scene.render.filepath = os.path.join(talent_dir, f"frame_{idx:02d}.png")
        bpy.ops.render.render(write_still=True)

    print(f"[cards-3d] rendered {talent} ({FRAME_COUNT} frames)")

# Reset pose cleanly and save .blend source
root.rotation_euler = (0.0, 0.0, 0.0)
root.location = Vector((0.0, 0.0, 0.0))
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print(f"[cards-3d] saved blend -> {BLEND_PATH}")
