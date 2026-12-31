#!/usr/bin/env python3
"""Processes the original Gemini-generated typing-hands art.

Source image lives in scripts/clean-assets/hands/hands.jpeg (original artwork
generated for this project with Google Gemini image generation/editing from
text prompts; no third-party or reference-game art was used). This script:

  1. Chroma-keys the flat magenta background (#FF00FF) with soft edges and
     edge despill against the key color.
  2. Splits the pair into left/right connected runs at the magenta gap.
  3. Fits each hand into a shared 30x32 logical frame (2x output) and packs
     the two frames into public/assets/classic/character/hands.png.
  4. Writes the typed manifest src/game/assets/generated/hands.generated.ts.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "scripts" / "clean-assets" / "hands" / "hands.jpeg"
OUT_FILE = ROOT / "public" / "assets" / "classic" / "character" / "hands.png"
MANIFEST = ROOT / "src" / "game" / "assets" / "generated" / "hands.generated.ts"

PIXEL_SCALE = 2
FRAME_WIDTH = 30
FRAME_HEIGHT = 32
FIT_WIDTH = 27
FIT_HEIGHT = 29
KEY_COLOR = (252, 2, 252)
ALPHA_LOW = 50
ALPHA_HIGH = 175


def alpha_lut() -> list[int]:
    table = []
    for value in range(256):
        if value <= ALPHA_LOW:
            table.append(255)
        elif value >= ALPHA_HIGH:
            table.append(0)
        else:
            span = ALPHA_HIGH - ALPHA_LOW
            table.append(int(round(255 * (ALPHA_HIGH - value) / span)))
    return table


def chroma_key(image: Image.Image) -> Image.Image:
    rgb = image.convert("RGB")
    red, green, blue = rgb.split()
    magentaness = ImageChops.subtract(ImageChops.darker(red, blue), green)
    alpha = magentaness.point(alpha_lut())
    alpha = alpha.filter(ImageFilter.MedianFilter(3))

    out = rgb.convert("RGBA")
    pixels = out.load()
    alpha_pixels = alpha.load()
    width, height = out.size
    kr, kg, kb = KEY_COLOR
    for y in range(height):
        for x in range(width):
            a = alpha_pixels[x, y]
            if a == 0:
                pixels[x, y] = (0, 0, 0, 0)
                continue
            r, g, b, _ = pixels[x, y]
            if a < 255:
                opacity = a / 255.0
                if opacity < 0.08:
                    pixels[x, y] = (0, 0, 0, 0)
                    continue
                r = int(max(0, min(255, (r - (1.0 - opacity) * kr) / opacity)))
                g = int(max(0, min(255, (g - (1.0 - opacity) * kg) / opacity)))
                b = int(max(0, min(255, (b - (1.0 - opacity) * kb) / opacity)))
            pixels[x, y] = (r, g, b, a)
    return out


def split_column_runs(keyed: Image.Image) -> list[tuple[int, int]]:
    alpha = keyed.getchannel("A")
    width, height = keyed.size
    runs: list[tuple[int, int]] = []
    start: int | None = None
    for x in range(width):
        column_has_fg = alpha.crop((x, 0, x + 1, height)).getbbox() is not None
        if column_has_fg and start is None:
            start = x
        elif not column_has_fg and start is not None:
            runs.append((start, x - 1))
            start = None
    if start is not None:
        runs.append((start, width - 1))
    # Merge tiny gaps (stray JPEG specks) into the nearest run.
    merged: list[tuple[int, int]] = []
    for run in runs:
        if merged and run[0] - merged[-1][1] <= 12:
            merged[-1] = (merged[-1][0], run[1])
        else:
            merged.append(run)
    return [run for run in merged if run[1] - run[0] > 30]


def fit_hand(keyed: Image.Image, x0: int, x1: int) -> Image.Image:
    crop = keyed.crop((x0, 0, x1 + 1, keyed.height))
    bbox = crop.getbbox()
    if bbox is None:
        raise SystemExit("Empty hand crop")
    crop = crop.crop(bbox)
    # The source faces the viewer; flip vertically so wrists/cuffs sit at the
    # top (character side) and fingers reach down onto the typewriter keys.
    crop = crop.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    max_w = FIT_WIDTH * PIXEL_SCALE
    max_h = FIT_HEIGHT * PIXEL_SCALE
    scale = min(max_w / crop.width, max_h / crop.height)
    w = max(1, int(round(crop.width * scale)))
    h = max(1, int(round(crop.height * scale)))
    resized = crop.resize((w, h), Image.Resampling.LANCZOS)
    frame = Image.new("RGBA", (FRAME_WIDTH * PIXEL_SCALE, FRAME_HEIGHT * PIXEL_SCALE), (0, 0, 0, 0))
    frame.alpha_composite(
        resized,
        ((frame.width - w) // 2, (frame.height - h) // 2),
    )
    return frame


def main() -> None:
    keyed = chroma_key(Image.open(SOURCE))
    runs = split_column_runs(keyed)
    if len(runs) != 2:
        raise SystemExit(f"Expected 2 hand runs, found {len(runs)}: {runs}")
    frames = [fit_hand(keyed, runs[0][0], runs[0][1]), fit_hand(keyed, runs[1][0], runs[1][1])]

    sheet = Image.new(
        "RGBA",
        (FRAME_WIDTH * PIXEL_SCALE * len(frames), FRAME_HEIGHT * PIXEL_SCALE),
        (0, 0, 0, 0),
    )
    for index, frame in enumerate(frames):
        sheet.alpha_composite(frame, (index * FRAME_WIDTH * PIXEL_SCALE, 0))
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_FILE, optimize=True)
    print(
        f"Wrote {OUT_FILE.relative_to(ROOT)} ({sheet.width}x{sheet.height}, "
        f"{OUT_FILE.stat().st_size / 1024:.1f} KiB)"
    )

    lines = [
        "// Auto-generated by scripts/process-hands.py. Do not edit manually.",
        "",
        f"export const HANDS_PIXEL_SCALE = {PIXEL_SCALE};",
        "",
        "export interface HandsSheet {",
        "  readonly file: string;",
        "  readonly frameWidth: number;",
        "  readonly frameHeight: number;",
        "  readonly frameCount: number;",
        "}",
        "",
        "export const HANDS_SHEET: HandsSheet = {",
        '  file: "character/hands.png",',
        f"  frameWidth: {FRAME_WIDTH},",
        f"  frameHeight: {FRAME_HEIGHT},",
        f"  frameCount: {len(frames)},",
        "};",
        "",
        "export const HAND_FRAMES = {",
        "  left: { frame: 0 },",
        "  right: { frame: 1 },",
        "} as const;",
        "",
        "export type HandSide = keyof typeof HAND_FRAMES;",
        "",
    ]
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
