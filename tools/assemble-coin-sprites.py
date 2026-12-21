"""
Assemble the Blender coin frames into horizontal CSS sprite sheets and animated GIF previews.

Usage (dev only, requires Pillow):
  python tools/assemble-coin-sprites.py --frames <dir with chaos/ and inspiration/> --out assets/coins
"""
import argparse
import os

from PIL import Image

FRAME_COUNT = 20
FRAME_SIZE = 192


def load_frames(folder):
    frames = []
    for index in range(FRAME_COUNT):
        path = os.path.join(folder, f"frame_{index:02d}.png")
        if not os.path.isfile(path):
            raise FileNotFoundError(path)
        frame = Image.open(path).convert("RGBA")
        if frame.size != (FRAME_SIZE, FRAME_SIZE):
            frame = frame.resize((FRAME_SIZE, FRAME_SIZE), Image.LANCZOS)
        frames.append(frame)
    return frames


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--frames", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    for kind in ("chaos", "inspiration"):
        frames = load_frames(os.path.join(args.frames, kind))
        sheet = Image.new("RGBA", (FRAME_SIZE * FRAME_COUNT, FRAME_SIZE), (0, 0, 0, 0))
        for index, frame in enumerate(frames):
            sheet.paste(frame, (index * FRAME_SIZE, 0))
        sheet_path = os.path.join(args.out, f"{kind}-coin-sheet.png")
        sheet.save(sheet_path, optimize=True)

        gif_path = os.path.join(args.out, f"{kind}-coin-preview.gif")
        gif_frames = [frame.convert("RGBA") for frame in frames]
        gif_frames[0].save(
            gif_path,
            save_all=True,
            append_images=gif_frames[1:],
            duration=110,
            loop=0,
            disposal=2,
            optimize=False,
        )
        print(f"[coins] {sheet_path} ({sheet.size[0]}x{sheet.size[1]}) and {gif_path}")


if __name__ == "__main__":
    main()
