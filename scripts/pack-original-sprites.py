#!/usr/bin/env python3
"""Packs curated sprite frames into dimension-based spritesheets.

Reads a JSON spec written by scripts/curate-original-assets.mjs:
  {"sheets": [{"name": "...", "frameWidth": W, "frameHeight": H,
               "frames": [{"source": "/abs/frame.png"}, ...]}]}
Writes <out_dir>/<name>.png for each sheet and prints sheet metadata JSON.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image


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
        frames = sheet["frames"]
        count = len(frames)
        cols = max(1, min(count, math.ceil(math.sqrt(count * frame_height / frame_width))))
        rows = math.ceil(count / cols)
        canvas = Image.new("RGBA", (cols * frame_width, rows * frame_height), (0, 0, 0, 0))
        for index, frame in enumerate(frames):
            image = Image.open(frame["source"]).convert("RGBA")
            if image.size != (frame_width, frame_height):
                raise ValueError(
                    f"Unexpected frame size for {frame['source']}: {image.size} "
                    f"(expected {frame_width}x{frame_height})"
                )
            x = (index % cols) * frame_width
            y = (index // cols) * frame_height
            canvas.paste(image, (x, y))
        canvas.save(out_dir / f"{name}.png", optimize=True)
        results[name] = {
            "cols": cols,
            "rows": rows,
            "width": cols * frame_width,
            "height": rows * frame_height,
            "frameCount": count,
        }

    print(json.dumps(results))


if __name__ == "__main__":
    main()
