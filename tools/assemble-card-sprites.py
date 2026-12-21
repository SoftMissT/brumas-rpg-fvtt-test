"""
Assemble the Blender 3D Extra Action Card frames into horizontal CSS sprite sheets
and animated GIF previews for all 5 Talents.

Usage:
  python tools/assemble-card-sprites.py --frames <dir> --out assets/cards
"""
import argparse
import os

from PIL import Image

TALENTS = ("combat", "movement", "survival", "social", "occult")
FRAME_COUNT = 20
FRAME_W = 220
FRAME_H = 320


def load_frames(folder):
    frames = []
    for index in range(FRAME_COUNT):
        path = os.path.join(folder, f"frame_{index:02d}.png")
        if not os.path.isfile(path):
            raise FileNotFoundError(path)
        frame = Image.open(path).convert("RGBA")
        if frame.size != (FRAME_W, FRAME_H):
            frame = frame.resize((FRAME_W, FRAME_H), Image.LANCZOS)
        frames.append(frame)
    return frames


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--frames", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    for talent in TALENTS:
        frames = load_frames(os.path.join(args.frames, talent))
        sheet = Image.new("RGBA", (FRAME_W * FRAME_COUNT, FRAME_H), (0, 0, 0, 0))
        for index, frame in enumerate(frames):
            sheet.paste(frame, (index * FRAME_W, 0))
        sheet_path = os.path.join(args.out, f"card-3d-{talent}-sheet.png")
        sheet.save(sheet_path, optimize=True)

        gif_path = os.path.join(args.out, f"card-3d-{talent}-preview.gif")
        frames[0].save(
            gif_path,
            save_all=True,
            append_images=frames[1:],
            duration=90,
            loop=0,
            disposal=2,
            optimize=False,
        )
        print(f"[cards-3d] {sheet_path} ({sheet.size[0]}x{sheet.size[1]}) and {gif_path}")


if __name__ == "__main__":
    main()
