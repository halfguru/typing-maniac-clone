#!/usr/bin/env python3
"""Packs curated sprite frames into 2x supersampled spritesheets.

The original FFDec exports are 1x, which look soft when the game camera zooms
2x on the 1250x1020 backing canvas. Every frame is resampled with Lanczos to
2x before packing; metadata frameWidth/frameHeight stay in logical pixels and
the runtime draws each frame at scale 0.5. Sheets that would exceed the GPU
texture limit (4096px) are split into numbered parts, and each sheet is
palette-quantized to 256 colours so payload stays close to the original 1x PNGs.

Reads a JSON spec written by scripts/curate-original-assets.mjs:
  {"sheets": [{"name": "...", "frameWidth": W, "frameHeight": H,
               "pixelScale": 2, "maxSheetSize": 4096,
               "frames": [{"source": "/abs/frame.png"}, ...]}]}
Writes <out_dir>/<part>.png for each sheet part and prints metadata JSON keyed
by the logical sheet name.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image


def grid_columns(count: int, scaled_width: int, scaled_height: int, max_cols: int, max_rows: int) -> int:
    min_cols = math.ceil(count / max_rows)
    ideal_cols = math.ceil(math.sqrt(count * scaled_height / scaled_width))
    return max(1, min(max_cols, max(min_cols, ideal_cols)))


def main() -> None:
    spec_path = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)
    spec = json.loads(spec_path.read_text(encoding="utf-8"))

    results = {}
    for sheet in spec["sheets"]:
        name = sheet["name"]
        frame_width = int(sheet["frameWidth"])
        frame_height = int(sheet["frameHeight"])
        pixel_scale = int(sheet.get("pixelScale", 1))
        max_sheet_size = int(sheet.get("maxSheetSize", 4096))
        frames = sheet["frames"]
        count = len(frames)
        scaled_width = frame_width * pixel_scale
        scaled_height = frame_height * pixel_scale
        max_cols = max(1, max_sheet_size // scaled_width)
        max_rows = max(1, max_sheet_size // scaled_height)
        capacity = max_cols * max_rows

        chunk_size = max(1, min(count, capacity))
        chunks = [frames[start : start + chunk_size] for start in range(0, count, chunk_size)]
        parts = []
        frame_start = 0
        for part_index, chunk in enumerate(chunks):
            part_name = name if len(chunks) == 1 else f"{name}_{part_index + 1}"
            cols = grid_columns(len(chunk), scaled_width, scaled_height, max_cols, max_rows)
            rows = math.ceil(len(chunk) / cols)
            canvas = Image.new(
                "RGBA", (cols * scaled_width, rows * scaled_height), (0, 0, 0, 0)
            )
            for local_index, frame in enumerate(chunk):
                image = Image.open(frame["source"]).convert("RGBA")
                if image.size != (frame_width, frame_height):
                    raise ValueError(
                        f"Unexpected frame size for {frame['source']}: {image.size} "
                        f"(expected {frame_width}x{frame_height})"
                    )
                if pixel_scale != 1:
                    image = image.resize((scaled_width, scaled_height), Image.Resampling.LANCZOS)
                x = (local_index % cols) * scaled_width
                y = (local_index // cols) * scaled_height
                canvas.paste(image, (x, y))
            # 256-colour palette keeps the 2x sheets compact while preserving
            # smooth Lanczos edges (the source art uses flat fills).
            palette = canvas.quantize(
                colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE
            )
            palette.save(out_dir / f"{part_name}.png", optimize=True)
            parts.append(
                {
                    "name": part_name,
                    "file": f"{part_name}.png",
                    "cols": cols,
                    "rows": rows,
                    "width": cols * scaled_width,
                    "height": rows * scaled_height,
                    "frameStart": frame_start,
                    "frameCount": len(chunk),
                }
            )
            frame_start += len(chunk)
        results[name] = parts

    print(json.dumps(results))


if __name__ == "__main__":
    main()
