"""Removes the baked placeholder 'M' glyphs from curated typewriter key frames.

FFDec renders dynamic text fields with placeholder text. The original game hides
those fields and draws the typed letters itself, so we clean the key frames and
render per-letter text at the same slot positions at runtime.
"""

from __future__ import annotations

import pathlib
import statistics

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEYS_DIR = ROOT / "public" / "assets" / "original" / "sprites" / "typewriterKeys"

SLOT_ORIGIN_X = 203.5
SLOT_SPACING = 27.0


def slot_centers(count: int) -> list[float]:
    return [SLOT_ORIGIN_X + (index - (count - 1) / 2) * SLOT_SPACING for index in range(count)]


def is_glyph_pixel(r: int, g: int, b: int, a: int) -> bool:
    if a < 60:
        return False
    # Cream placeholder glyphs are warm/light; key faces are dark blue (b > r).
    return r >= b - 8 and r + g + b > 250 and r > 95 and g > 85


def is_blue_face(r: int, g: int, b: int, a: int) -> bool:
    return a > 180 and b > r + 8 and b < 150


def clean_frame(path: pathlib.Path, count: int) -> None:
    from PIL import Image

    image = Image.open(path).convert("RGBA")
    pixels = image.load()
    width, height = image.size

    for center in slot_centers(count):
        left = max(0, int(round(center - 10)))
        right = min(width - 1, int(round(center + 10)))
        slot_left = max(0, int(round(center - 13)))
        slot_right = min(width - 1, int(round(center + 13)))

        row_fill: dict[int, tuple[int, int, int] | None] = {}
        for y in range(6, 46):
            blues = []
            for x in range(slot_left, slot_right + 1):
                r, g, b, a = pixels[x, y]
                if is_blue_face(r, g, b, a):
                    blues.append((r, g, b))
            if blues:
                row_fill[y] = (
                    int(statistics.median(c[0] for c in blues)),
                    int(statistics.median(c[1] for c in blues)),
                    int(statistics.median(c[2] for c in blues)),
                )
            else:
                row_fill[y] = None

        last_valid: tuple[int, int, int] | None = None
        for y in range(6, 46):
            if row_fill[y] is not None:
                last_valid = row_fill[y]
            elif last_valid is not None:
                row_fill[y] = last_valid
        next_valid: tuple[int, int, int] | None = None
        for y in range(45, 5, -1):
            if row_fill[y] is not None:
                next_valid = row_fill[y]
            elif next_valid is not None:
                row_fill[y] = next_valid

        # Fill the entire inner key face with the row's median face color.
        # This removes glyph antialiasing/specks cleanly while keeping the
        # dark-blue vertical gradient and the outer tile bevel intact.
        for y in range(6, 46):
            fill = row_fill[y]
            if fill is None:
                continue
            blue_count = 0
            for x in range(left, right + 1):
                r, g, b, a = pixels[x, y]
                if is_blue_face(r, g, b, a):
                    blue_count += 1
            if blue_count < 4:
                continue
            for x in range(left, right + 1):
                pixels[x, y] = (fill[0], fill[1], fill[2], 255)

    image.save(path)


def main() -> None:
    for count in range(1, 14):
        path = KEYS_DIR / f"teclas_{count}.png"
        if path.exists():
            clean_frame(path, count)
            print(f"cleaned {path.name}")


if __name__ == "__main__":
    main()
