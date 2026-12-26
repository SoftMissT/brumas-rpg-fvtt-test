#!/usr/bin/env python3
"""Generate the Brumas RPG d12 face textures for Dice So Nice (DsN).

Extracts the official Brumas RPG symbols from tools/dice/sources/*.png:
  1        -> critical-failure  (skull / Chaos Coin)
  2..7     -> failure           (blank transparent face - no symbol)
  8..11    -> success           (serif "1")
  12       -> extraordinary     (lightning bolt / Inspiration Coin)

Outputs (DsN wants 256x256 PNG/JPG/GIF/WebP, never SVG):
  assets/dice/labels/<key>.png        RGBA, dark ink (#0B0B0B) for bright dice
  assets/dice/labels-light/<key>.png  RGBA, light ink (#F2F2F2) for black die
  assets/dice/bump/<key>.png          height map, lighter = higher
  assets/dice/emissive/<key>.png      glow map, only 'extraordinary' glows
  docs/dice-preview.png               approximate preview, NOT a DsN render

Usage:  python tools/dice/make_faces.py
Needs:  Pillow
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SIZE = 256            # DsN texture size
FIT_RATIO = 0.60      # keep symbol comfortably inside d12 pentagon safe area

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "tools" / "dice" / "sources"
OUT = ROOT / "assets" / "dice"
PREVIEW = ROOT / "docs" / "dice-preview.png"

DARK_INK = (11, 11, 11)
LIGHT_INK = (242, 242, 242)

# Inner pentagon background color in the reference PNGs: RGB(224, 122, 255)
BG_R, BG_G, BG_B = 224.0, 122.0, 255.0

# face value -> symbol key (labels follow value order: index 0 is value 1)
FACE_KEYS = (
    ["critical-failure"]
    + ["failure"] * 6
    + ["success"] * 4
    + ["extraordinary"]
)

# Official Brumas RPG dice colorsets (verified against docs/Dados Customizados.md GIFs + palette JPEGs)
COLORSETS = {
    "talent": {
        "name": "talent (purple)",
        "background": "BA35F2",
        "edge": "7B17A6",
        "outline": "0D0D0D",
        "glow": "D136FF",
        "foreground": "0D0D0D",
        "light_ink": False,
    },
    "knowledge": {
        "name": "knowledge (black)",
        "background": "3B3B3B",
        "edge": "0B0B0B",
        "outline": "0B0B0B",
        "glow": "737373",
        "foreground": "F2F2F2",
        "light_ink": True,
    },
    "advantage": {
        "name": "advantage (green)",
        "background": "79F281",
        "edge": "0C590A",
        "outline": "044002",
        "glow": "388C35",
        "foreground": "0D0D0D",
        "light_ink": False,
    },
    "bonus": {
        "name": "bonus (yellow)",
        "background": "FFCC3A",
        "edge": "BF7E06",
        "outline": "714E01",
        "glow": "FFB60A",
        "foreground": "0D0D0D",
        "light_ink": False,
    },
}


def extract_symbol_mask(src_path):
    """Extract clean anti-aliased alpha mask of the black symbol from the center pentagon."""
    im = Image.open(src_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    # Keep only pixels strictly inside the inner bright pentagon (exclude outer purple facets)
    cx, cy = w * 0.5, h * 0.515
    radius = w * 0.31
    mask_poly = Image.new("L", (w, h), 0)
    poly_pts = [
        (cx + radius * math.cos(math.radians(-90 + 72 * i)),
         cy + radius * math.sin(math.radians(-90 + 72 * i)))
        for i in range(5)
    ]
    ImageDraw.Draw(mask_poly).polygon(poly_pts, fill=255)
    poly_px = mask_poly.load()

    raw_alpha = Image.new("L", (w, h), 0)
    out_px = raw_alpha.load()

    for y in range(h):
        for x in range(w):
            if poly_px[x, y] == 0:
                continue
            r, g, b, a = px[x, y]
            if a < 10:
                continue
            # Symbol is pure black (0,0,0) blended against flat (224, 122, 255)
            # Compute coverage: 1.0 when black, 0.0 when background
            cov = 1.0 - (r / BG_R + g / BG_G + b / BG_B) / 3.0
            if cov < 0.06:
                continue
            # Stretch anti-aliased range slightly for crisp edges
            val = max(0.0, min(1.0, (cov - 0.06) / 0.88))
            out_px[x, y] = int(round(val * 255))

    bbox = raw_alpha.getbbox()
    if not bbox:
        return Image.new("L", (SIZE, SIZE), 0)

    cropped = raw_alpha.crop(bbox)
    cw, ch = cropped.size
    target = int(round(SIZE * FIT_RATIO))
    scale = min(target / cw, target / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.LANCZOS)

    canvas = Image.new("L", (SIZE, SIZE), 0)
    ox = (SIZE - nw) // 2
    oy = (SIZE - nh) // 2
    canvas.paste(resized, (ox, oy))
    return canvas


def build_label(mask, rgb):
    img = Image.new("RGBA", (SIZE, SIZE), rgb + (0,))
    img.putalpha(mask)
    return img


def build_bump(mask):
    if not mask.getbbox():
        return Image.new("RGB", (SIZE, SIZE), (0, 0, 0))
    return mask.filter(ImageFilter.GaussianBlur(1.2)).convert("RGB")


def build_emissive(mask, glow):
    if not glow or not mask.getbbox():
        return Image.new("RGB", (SIZE, SIZE), (0, 0, 0))
    return mask.filter(ImageFilter.GaussianBlur(0.8)).convert("RGB")


def render_all():
    for sub in ("labels", "labels-light", "bump", "emissive"):
        (OUT / sub).mkdir(parents=True, exist_ok=True)

    masks = {
        "critical-failure": extract_symbol_mask(SOURCES / "critical-failure.png"),
        "failure": Image.new("L", (SIZE, SIZE), 0),
        "success": extract_symbol_mask(SOURCES / "success.png"),
        "extraordinary": extract_symbol_mask(SOURCES / "extraordinary.png"),
    }

    labels_dark = {}
    labels_light = {}
    for key, mask in masks.items():
        labels_dark[key] = build_label(mask, DARK_INK)
        labels_light[key] = build_label(mask, LIGHT_INK)
        labels_dark[key].save(OUT / "labels" / f"{key}.png")
        labels_light[key].save(OUT / "labels-light" / f"{key}.png")
        build_bump(mask).save(OUT / "bump" / f"{key}.png")
        build_emissive(mask, key == "extraordinary").save(OUT / "emissive" / f"{key}.png")

    return labels_dark, labels_light


# ---------------------------------------------------------------- preview
def pentagon(cx, cy, r):
    return [(cx + r * math.cos(math.radians(-90 + 72 * i)),
             cy + r * math.sin(math.radians(-90 + 72 * i))) for i in range(5)]


def render_preview(labels_dark, labels_light):
    tile, left, top = 150, 180, 40
    sheet = Image.new("RGB", (left + 12 * tile, top + 4 * tile), (24, 24, 28))
    d = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=16)
    for v in range(1, 13):
        d.text((left + (v - 1) * tile + tile // 2 - 6, 10), str(v), fill=(200, 200, 200), font=font)
    for row, (key, roles) in enumerate(COLORSETS.items()):
        cy = top + row * tile + tile // 2
        d.text((12, cy - 9), roles["name"], fill=(200, 200, 200), font=font)
        face_set = labels_light if roles["light_ink"] else labels_dark
        for v in range(1, 13):
            cx = left + (v - 1) * tile + tile // 2
            r = tile * 0.47
            d.polygon(pentagon(cx, cy, r), fill="#" + roles["background"], outline="#" + roles["edge"], width=5)
            icon = face_set[FACE_KEYS[v - 1]].resize((int(r * 2), int(r * 2)), Image.LANCZOS)
            sheet.paste(icon, (int(cx - r), int(cy - r)), icon)
    PREVIEW.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(PREVIEW)


if __name__ == "__main__":
    dark, light = render_all()
    render_preview(dark, light)
    for key, roles in COLORSETS.items():
        print(key, roles)
    print("ok:", OUT, PREVIEW)
