#!/usr/bin/env python3
"""Generates original clean-room sprite sheets for the Typewright remake.

All artwork is drawn procedurally with Pillow from simple vector shapes; no
frames from the original game are used. Logical frame sizes/offsets match
`scripts/clean-assets/sprite-layout.json` so gameplay placement and animation
timings stay unchanged. Frames are rendered at 4x logical size and downsampled
to 2x sheets, then palette-quantized to keep payload compact.
"""

from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
LAYOUT = ROOT / "scripts" / "clean-assets" / "sprite-layout.json"
OUT_DIR = ROOT / "public" / "assets" / "classic" / "sprites" / "sheets"
GENERATED = ROOT / "src" / "game" / "assets" / "generated" / "originalSprites.generated.ts"

PIXEL_SCALE = 2
DRAW_SCALE = 4  # supersample, then downsample to PIXEL_SCALE
MAX_SHEET_SIZE = 4096

# Clean-room palette.
INK = (27, 38, 47, 255)
PAPER = (255, 244, 214, 255)
PAPER_SHADOW = (223, 197, 148, 255)
BRASS = (225, 177, 92, 255)
BRASS_LIGHT = (255, 226, 166, 255)
TEAL = (42, 139, 146, 255)
TEAL_DARK = (22, 83, 92, 255)
CORAL = (232, 108, 81, 255)
SKIN = (241, 194, 155, 255)
SKIN_SHADE = (216, 161, 120, 255)
HAIR = (49, 39, 69, 255)
HAIR_LIGHT = (71, 56, 98, 255)
WHITE = (255, 255, 255, 255)
CYAN = (108, 226, 230, 255)
RED = (238, 92, 82, 255)
AMBER = (246, 177, 72, 255)


def rgba(hex_color: int, alpha: int = 255) -> tuple[int, int, int, int]:
    return ((hex_color >> 16) & 255, (hex_color >> 8) & 255, hex_color & 255, alpha)


def with_alpha(image: Image.Image, factor: float) -> Image.Image:
    if factor >= 0.999:
        return image
    out = image.copy()
    alpha = out.getchannel("A").point(lambda value: int(value * max(0.0, factor)))
    out.putalpha(alpha)
    return out


def rotate_about(image: Image.Image, angle_deg: float, center: tuple[float, float]) -> Image.Image:
    if abs(angle_deg) < 0.01:
        return image
    return image.rotate(angle_deg, resample=Image.Resampling.BICUBIC, center=center, expand=False)


class Painter:
    """Draws shapes in logical coordinates onto a supersampled RGBA canvas."""

    def __init__(self, width: int, height: int):
        self.width = width
        self.height = height
        self.scale = DRAW_SCALE
        self.image = Image.new("RGBA", (width * self.scale, height * self.scale), (0, 0, 0, 0))
        self.draw = ImageDraw.Draw(self.image)

    def _s(self, value: float) -> int:
        return int(round(value * self.scale))

    def _box(self, x0: float, y0: float, x1: float, y1: float) -> list[int]:
        return [self._s(x0), self._s(y0), self._s(x1), self._s(y1)]

    def rect(self, x0: float, y0: float, x1: float, y1: float, fill: tuple[int, int, int, int]) -> None:
        self.draw.rectangle(self._box(x0, y0, x1, y1), fill=fill)

    def rrect(
        self,
        x0: float,
        y0: float,
        x1: float,
        y1: float,
        radius: float,
        fill: tuple[int, int, int, int] | None = None,
        outline: tuple[int, int, int, int] | None = None,
        width: float = 1.0,
    ) -> None:
        self.draw.rounded_rectangle(
            self._box(x0, y0, x1, y1),
            radius=max(0, self._s(radius)),
            fill=fill,
            outline=outline,
            width=max(1, self._s(width)) if outline else 0,
        )

    def ellipse(
        self,
        cx: float,
        cy: float,
        rx: float,
        ry: float,
        fill: tuple[int, int, int, int] | None = None,
        outline: tuple[int, int, int, int] | None = None,
        width: float = 1.0,
    ) -> None:
        self.draw.ellipse(
            self._box(cx - rx, cy - ry, cx + rx, cy + ry),
            fill=fill,
            outline=outline,
            width=max(1, self._s(width)) if outline else 0,
        )

    def circle(
        self,
        cx: float,
        cy: float,
        radius: float,
        fill: tuple[int, int, int, int] | None = None,
        outline: tuple[int, int, int, int] | None = None,
        width: float = 1.0,
    ) -> None:
        self.ellipse(cx, cy, radius, radius, fill, outline, width)

    def polygon(
        self,
        points: list[tuple[float, float]],
        fill: tuple[int, int, int, int] | None = None,
        outline: tuple[int, int, int, int] | None = None,
    ) -> None:
        self.draw.polygon(
            [(self._s(x), self._s(y)) for x, y in points], fill=fill, outline=outline
        )

    def line(
        self,
        points: list[tuple[float, float]],
        fill: tuple[int, int, int, int],
        width: float = 1.0,
    ) -> None:
        self.draw.line(
            [(self._s(x), self._s(y)) for x, y in points],
            fill=fill,
            width=max(1, self._s(width)),
            joint="curve",
        )

    def arc(
        self,
        cx: float,
        cy: float,
        rx: float,
        ry: float,
        start: float,
        end: float,
        fill: tuple[int, int, int, int],
        width: float = 1.0,
    ) -> None:
        self.draw.arc(
            self._box(cx - rx, cy - ry, cx + rx, cy + ry),
            start=start,
            end=end,
            fill=fill,
            width=max(1, self._s(width)),
        )

    def finish(self) -> Image.Image:
        target = (self.width * PIXEL_SCALE, self.height * PIXEL_SCALE)
        return self.image.resize(target, Image.Resampling.LANCZOS)


def draw_desk(key: str, w: int, h: int) -> Image.Image:
    p = Painter(w, h)
    # The desk fills its 145x84 frame: top surface first, drawer/legs below.
    # Shadow under desk.
    p.rrect(10, 72, 137, 83, 4, fill=rgba(0x120C08))
    # Desktop slab and rolled front edge.
    p.rrect(4, 2, 141, 30, 7, fill=rgba(0x8A542E))
    p.rrect(4, 2, 141, 19, 7, fill=rgba(0xB47743))
    p.rrect(10, 4, 135, 11, 4, fill=rgba(0xD0985F))
    p.rrect(4, 24, 141, 35, 6, fill=rgba(0x70401F))
    # Teal writing mat where the typewriter sits.
    p.rrect(15, 8, 130, 27, 6, fill=TEAL_DARK)
    p.rrect(18, 10, 127, 24, 5, fill=TEAL)
    p.line([(22, 13), (123, 13)], rgba(0x6CC7C9), 1.0)
    # Drawer front with brass pull.
    p.rrect(51, 35, 124, 74, 6, fill=rgba(0x70401F))
    p.rrect(57, 40, 118, 68, 4, fill=rgba(0x8A542E))
    p.rrect(72, 50, 103, 53, 1.5, fill=BRASS)
    p.circle(87.5, 57, 2.4, fill=BRASS_LIGHT)
    # Legs / side panels.
    p.rrect(8, 35, 25, 80, 3, fill=rgba(0x633A1D))
    p.rrect(124, 35, 139, 80, 3, fill=rgba(0x633A1D))
    p.line([(27, 35), (51, 35)], rgba(0x4A2914), 1.2)
    return p.finish()


def draw_typewriter(key: str, w: int, h: int) -> Image.Image:
    p = Painter(w, h)
    # Paper roll behind.
    p.rrect(14, 2, 60, 14, 3, fill=PAPER)
    p.line([(18, 6), (56, 6)], PAPER_SHADOW, 1.0)
    p.line([(18, 9), (48, 9)], PAPER_SHADOW, 1.0)
    # Body.
    p.rrect(5, 13, 69, 34, 6, fill=TEAL_DARK)
    p.rrect(7, 14, 67, 25, 5, fill=TEAL)
    p.rrect(12, 22, 62, 33, 4, fill=rgba(0x123A42))
    # Key rows (clean circular keys).
    key_colors = [PAPER, BRASS_LIGHT, PAPER]
    for row, count in [(0, 6), (1, 5)]:
        y = 26.5 + row * 4.5
        start = 20 + row * 3
        for index in range(count):
            x = start + index * 6.2
            p.circle(x, y, 2.2, fill=key_colors[(index + row) % 3], outline=TEAL_DARK, width=0.6)
    # Carriage bar.
    p.rrect(11, 16, 63, 19, 2, fill=BRASS)
    p.line([(12, 20), (62, 20)], rgba(0x0D2B31), 1.0)
    return p.finish()


def draw_tower(key: str, w: int, h: int) -> Image.Image:
    good = key.startswith("towerGood")
    frame = int(key.split(".")[-1])
    max_frame = 15 if good else 38
    ratio = (frame - 1) / max(1, max_frame - 1)
    p = Painter(w, h)
    rng = random.Random(100 if good else 200)
    sheet_count = 1 + int(round(ratio * (11 if good else 22)))
    bottom = h - 6
    if good:
        stack_width = 36 + ratio * 26
        sheet_h = 8.2
        x_center = w / 2
    else:
        stack_width = 72 + ratio * 92
        sheet_h = 4.6
        x_center = w / 2
    colors = [PAPER, PAPER_SHADOW, (244, 231, 200, 255), (236, 220, 184, 255)]
    edge = CYAN if good else RED
    for index in range(sheet_count):
        y1 = bottom - index * sheet_h
        y0 = y1 - sheet_h + 1.2
        if y0 < 4:
            break
        jitter = rng.uniform(-3.0, 3.0) if good else rng.uniform(-8.0, 8.0)
        width = stack_width * rng.uniform(0.82, 1.0)
        x0 = x_center - width / 2 + jitter
        x1 = x0 + width
        fill = colors[index % len(colors)]
        p.rrect(x0, y0, x1, y1, 2.0, fill=fill, outline=rgba(0x7A5A3A), width=0.8)
        # Colored page edge stripe.
        p.rrect(x0 + 3, y0 + sheet_h * 0.38, x1 - 3, y0 + sheet_h * 0.68, 0.8, fill=edge)
        # Tiny ink lines.
        p.line([(x0 + 8, y0 + 2.0), (x0 + width * 0.62, y0 + 2.0)], rgba(0x7A5A3A), 0.7)
    # Top highlight sheet.
    p.line([(x_center - stack_width * 0.28, bottom - sheet_count * sheet_h + 4), (x_center + stack_width * 0.12, bottom - sheet_count * sheet_h + 4)], edge, 1.4)
    return p.finish()


def draw_indicator(key: str, w: int, h: int) -> Image.Image:
    good = key.startswith("indicatorGood")
    frame = int(key.split(".")[-1])
    ratio = (frame - 1) / 49.0
    p = Painter(w, h)
    # Vertical rounded rail.
    p.rrect(2.0, 3, 7.0, h - 3, 2.5, fill=rgba(0x0B1B22), outline=BRASS, width=0.9)
    fill_height = max(2.0, (h - 10) * ratio)
    accent = CYAN if good else RED
    p.rrect(3.3, h - 5 - fill_height, 5.7, h - 5, 1.2, fill=accent)
    p.rrect(3.8, h - 5 - fill_height, 4.6, h - 5, 0.4, fill=WHITE)
    # Tick marks.
    for index in range(5):
        y = 12 + index * ((h - 24) / 4)
        p.line([(1.5, y), (7.5, y)], rgba(0xD7A45A, 160), 0.5)
    return p.finish()


def draw_paper(p: Painter, cx: float, cy: float, width: float, height: float, angle: float = 0.0) -> None:
    p.rrect(cx - width / 2 + 1.5, cy - height / 2 + 2.0, cx + width / 2 + 1.5, cy + height / 2 + 2.0, 2.5, fill=rgba(0x000000, 90))
    p.rrect(cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2, 2.5, fill=PAPER, outline=rgba(0xB9874A), width=0.7)
    for row in range(3):
        y = cy - height * 0.25 + row * max(2.2, height * 0.18)
        p.line([(cx - width * 0.32, y), (cx + width * (0.22 - row * 0.08), y)], rgba(0x8A6A48), 0.8)
    if abs(angle) > 0.01:
        # Apply tilt by replacing the painter image with a rotated copy.
        center = (p._s(cx), p._s(cy))
        rotated = p.image.rotate(angle, resample=Image.Resampling.BICUBIC, center=center, expand=False)
        p.image = rotated
        p.draw = ImageDraw.Draw(p.image)


def draw_paper_plane(p: Painter, cx: float, cy: float, scale: float, angle_deg: float = 0.0) -> None:
    # Draw onto a temporary transparent layer, rotate, then composite.
    size = int(64 * p.scale)
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    c = size / 2
    s = scale * p.scale
    body = [(c - 23 * s, c + 6 * s), (c + 24 * s, c - 6 * s), (c + 2 * s, c + 4 * s)]
    wing = [(c - 23 * s, c + 6 * s), (c + 2 * s, c + 4 * s), (c - 4 * s, c + 16 * s)]
    fold = [(c + 2 * s, c + 4 * s), (c + 24 * s, c - 6 * s), (c + 7 * s, c + 11 * s)]
    d.polygon(body, fill=PAPER, outline=rgba(0x8A6A48))
    d.polygon(wing, fill=PAPER_SHADOW, outline=rgba(0x8A6A48))
    d.polygon(fold, fill=WHITE, outline=rgba(0x8A6A48))
    d.line([(c - 21 * s, c + 6 * s), (c + 20 * s, c - 4 * s)], TEAL, int(max(1, 1.2 * s)))
    if abs(angle_deg) > 0.01:
        layer = layer.rotate(angle_deg, resample=Image.Resampling.BICUBIC, center=(c, c), expand=False)
    p.image.alpha_composite(layer, (int(p._s(cx) - c), int(p._s(cy) - c)))
    p.draw = ImageDraw.Draw(p.image)


def draw_book_icon(p: Painter, cx: float, cy: float, scale: float) -> None:
    w = 34 * scale
    h = 27 * scale
    p.ellipse(cx, cy, w * 0.72, h * 0.72, fill=rgba(0x7A4AD6, 55))
    p.rrect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 3.5 * scale, fill=rgba(0x4B2B8F), outline=BRASS_LIGHT, width=1.2)
    p.rrect(cx - w / 2 + 2.2 * scale, cy - h / 2 + 2.2 * scale, cx - 0.4 * scale, cy + h / 2 - 2.0 * scale, 2.0 * scale, fill=PAPER, outline=rgba(0xB9874A), width=0.6)
    p.rrect(cx + 0.4 * scale, cy - h / 2 + 2.2 * scale, cx + w / 2 - 2.2 * scale, cy + h / 2 - 2.0 * scale, 2.0 * scale, fill=PAPER, outline=rgba(0xB9874A), width=0.6)
    p.line([(cx, cy - h / 2 + 2.5 * scale), (cx, cy + h / 2 - 2.2 * scale)], rgba(0x8A6A48), 0.9)
    for row in range(3):
        y = cy - h * 0.18 + row * h * 0.18
        p.line([(cx - w * 0.36, y), (cx - w * 0.13, y)], rgba(0x9A7B57), 0.7)
        p.line([(cx + w * 0.13, y), (cx + w * 0.36, y)], rgba(0x9A7B57), 0.7)
    p.polygon([(cx, cy - h * 0.56), (cx + 4.2 * scale, cy - h * 0.72), (cx + 8.4 * scale, cy - h * 0.56), (cx + 4.2 * scale, cy - h * 0.66)], fill=CORAL)
    # Sparkles.
    for index, (sx, sy) in enumerate([(-22, -16), (23, -13), (-17, 17), (20, 16)]):
        p.circle(cx + sx * scale, cy + sy * scale, 2.2 * scale - index * 0.25 * scale, fill=BRASS_LIGHT)


def draw_bonus(key: str, w: int, h: int) -> Image.Image:
    p = Painter(w, h)
    group = key.split(".")[0]
    frame = int(key.split(".")[-1])
    cx, cy = w / 2, h / 2
    if group == "bonusPlane":
        progress = (frame - 1) / 23.0
        # Paper scroll -> plane transformation.
        scroll_alpha = max(0.0, 1.0 - progress * 2.6)
        if scroll_alpha > 0.01:
            layer = Painter(w, h)
            layer.rrect(cx - 37, cy - 11, cx + 37, cy + 11, 4.5, fill=PAPER, outline=rgba(0x9A7448), width=1.2)
            layer.rrect(cx - 42, cy - 15, cx - 31, cy + 15, 4.0, fill=PAPER_SHADOW, outline=rgba(0x8A643C), width=1.0)
            layer.rrect(cx + 31, cy - 15, cx + 42, cy + 15, 4.0, fill=PAPER_SHADOW, outline=rgba(0x8A643C), width=1.0)
            for row in range(3):
                y = cy - 5 + row * 5
                layer.line([(cx - 23, y), (cx + 21, y)], rgba(0x9A7448), 0.9)
            layer.line([(cx, cy - 16), (cx, cy + 16)], CORAL, 2.0)
            p.image.alpha_composite(with_alpha(layer.image, scroll_alpha))
            p.draw = ImageDraw.Draw(p.image)
        plane_alpha = min(1.0, max(0.0, (progress - 0.12) * 2.2))
        if plane_alpha > 0.01:
            layer = Painter(w, h)
            draw_paper_plane(layer, cx, cy - progress * 8, 0.72 + 0.34 * progress, -8 + progress * 12)
            p.image.alpha_composite(with_alpha(layer.image, plane_alpha))
            p.draw = ImageDraw.Draw(p.image)
        return p.finish()
    if group == "bonusBook":
        progress = (frame - 94) / 28.0
        plane_alpha = max(0.0, 1.0 - progress * 2.4)
        if plane_alpha > 0.01:
            layer = Painter(w, h)
            draw_paper_plane(layer, cx, cy, 0.86 - progress * 0.2, progress * 18)
            p.image.alpha_composite(with_alpha(layer.image, plane_alpha))
            p.draw = ImageDraw.Draw(p.image)
        book_alpha = min(1.0, max(0.0, progress * 2.0))
        if book_alpha > 0.01:
            layer = Painter(w, h)
            draw_book_icon(layer, cx, cy, 0.66 + progress * 0.42)
            p.image.alpha_composite(with_alpha(layer.image, book_alpha))
            p.draw = ImageDraw.Draw(p.image)
        return p.finish()
    # bonusCrash: plane tumbles and breaks into scraps/smoke.
    progress = (frame - 123) / 45.0
    plane_alpha = max(0.0, 1.0 - max(0.0, progress - 0.55) * 2.4)
    if plane_alpha > 0.01:
        layer = Painter(w, h)
        draw_paper_plane(
            layer,
            cx - 12 + progress * 26,
            cy - 10 + progress * 34,
            0.86 - progress * 0.25,
            progress * 260,
        )
        p.image.alpha_composite(with_alpha(layer.image, plane_alpha))
        p.draw = ImageDraw.Draw(p.image)
    rng = random.Random(77)
    scrap_count = 4 + int(progress * 9)
    for index in range(scrap_count):
        angle = rng.uniform(0, math.tau)
        dist = 8 + progress * rng.uniform(26, 62)
        sx = cx + math.cos(angle) * dist
        sy = cy + 8 + math.sin(angle) * dist * 0.7
        size = rng.uniform(4, 9) * (1.0 - progress * 0.3)
        p.polygon(
            [(sx - size, sy - size * 0.4), (sx + size, sy - size * 0.7), (sx + size * 0.6, sy + size * 0.6), (sx - size * 0.8, sy + size * 0.4)],
            fill=PAPER,
            outline=rgba(0x8A6A48),
        )
    if progress > 0.55:
        smoke = (progress - 0.55) / 0.45
        for index in range(3):
            p.circle(cx - 8 + index * 8, cy + 12 - smoke * 4, (7 + smoke * 8) * (1 - index * 0.18), fill=rgba(0x9A8F85, int(130 * (1 - smoke * 0.4))))
    return p.finish()


def draw_frost_burst(key: str, w: int, h: int) -> Image.Image:
    frame = int(key.split(".")[-1])
    progress = (frame - 1) / 15.0
    p = Painter(w, h)
    cx, cy = w / 2, h / 2 + 4
    outer = 24 + progress * 84
    inner = outer * 0.38
    for index in range(12):
        angle = index * math.tau / 12 + progress * 0.3
        half = 0.13 if index % 2 == 0 else 0.09
        length = outer if index % 2 == 0 else outer * 0.72
        points = [
            (cx + math.cos(angle - half) * inner, cy + math.sin(angle - half) * inner),
            (cx + math.cos(angle) * length, cy + math.sin(angle) * length),
            (cx + math.cos(angle + half) * inner, cy + math.sin(angle + half) * inner),
        ]
        p.polygon(points, fill=CYAN if index % 2 == 0 else rgba(0xDFF7FF), outline=WHITE)
    p.circle(cx, cy, 10 + progress * 12, fill=rgba(0xE8FAFF), outline=CYAN, width=1.6)
    p.circle(cx, cy, 5 + progress * 5, fill=WHITE)
    for index in range(10):
        angle = index * math.tau / 10 + 0.4
        dist = 34 + progress * 92
        p.circle(cx + math.cos(angle) * dist, cy + math.sin(angle) * dist * 0.62, 2.4 - progress * 1.1, fill=WHITE)
    result = p.finish()
    return with_alpha(result, 1.0 if progress < 0.62 else max(0.15, 1.0 - (progress - 0.62) * 2.0))


def draw_fire_burst(key: str, w: int, h: int) -> Image.Image:
    frame = int(key.split(".")[-1])
    progress = (frame - 1) / 24.0
    p = Painter(w, h)
    cx, cy = w / 2, h / 2 + 12
    rng = random.Random(31)
    # Outer flame tongues.
    for index in range(9):
        angle = -math.pi / 2 + (index - 4) * 0.3
        length = (24 + progress * 62) * rng.uniform(0.7, 1.05)
        base = 10 + progress * 20
        tip = (cx + math.cos(angle) * length, cy + math.sin(angle) * length * 0.9)
        left = (cx + math.cos(angle - 0.24) * base, cy + math.sin(angle - 0.24) * base)
        right = (cx + math.cos(angle + 0.24) * base, cy + math.sin(angle + 0.24) * base)
        p.polygon([left, tip, right], fill=(232, 76, 38, 255))
    p.ellipse(cx, cy - progress * 12, 16 + progress * 30, 20 + progress * 38, fill=AMBER)
    p.ellipse(cx, cy - progress * 8, 9 + progress * 16, 12 + progress * 24, fill=(255, 236, 164, 255))
    for index in range(10):
        angle = rng.uniform(0, math.tau)
        dist = 16 + progress * rng.uniform(30, 64)
        p.circle(cx + math.cos(angle) * dist, cy + math.sin(angle) * dist * 0.8 - progress * 8, max(1.0, 2.8 - progress * 1.5), fill=AMBER)
    result = p.finish()
    return with_alpha(result, 1.0 if progress < 0.56 else max(0.12, 1.0 - (progress - 0.56) * 2.1))


def draw_thaw_effect(key: str, w: int, h: int) -> Image.Image:
    frame = int(key.split(".")[-1])
    progress = (frame - 1) / 32.0
    p = Painter(w, h)
    cx = w / 2
    # Frost slab shrinking/splitting.
    slab_width = max(18.0, 146 * (1.0 - progress * 0.85))
    p.rrect(cx - slab_width / 2, 11, cx + slab_width / 2, 27, 7, fill=rgba(0xDDF6FF), outline=CYAN, width=1.4)
    p.line([(cx - slab_width * 0.32, 18), (cx + slab_width * 0.28, 18)], WHITE, 1.2)
    if progress > 0.2:
        for index in range(3):
            x = cx + (index - 1) * 20
            crack = 4 + progress * 12
            p.line([(x, 12), (x - crack * 0.4, 21), (x + crack * 0.3, 27)], CYAN, 1.1)
    # Dripping droplets.
    for index in range(7):
        phase = (progress + index / 7.0) % 1.0
        x = cx - 66 + index * 22
        y = 30 + phase * 22
        radius = 3.2 * (1.0 - phase * 0.4)
        p.ellipse(x, y, radius * 0.8, radius * 1.3, fill=CYAN)
        p.circle(x - 0.8, y - 0.8, radius * 0.3, fill=WHITE)
    result = p.finish()
    return with_alpha(result, 1.0 - progress * 0.45)


def draw_paper_fly(key: str, w: int, h: int) -> Image.Image:
    frame = int(key.split(".")[-1])
    progress = (frame - 1) / 24.0
    p = Painter(w, h)
    x = 22 + progress * 170
    y = h / 2 + math.sin(progress * math.pi * 3.0) * 9
    angle = math.sin(progress * math.pi * 4.0) * 19
    layer = Painter(w, h)
    draw_paper(layer, x, y, 42, 26, angle)
    # Motion trails.
    p.line([(x - 30, y + 4), (x - 14, y + 1)], (255, 244, 214, 150), 1.0)
    p.line([(x - 25, y - 5), (x - 11, y - 3)], (255, 244, 214, 110), 0.8)
    p.image.alpha_composite(layer.image)
    p.draw = ImageDraw.Draw(p.image)
    result = p.finish()
    return with_alpha(result, 1.0 - max(0.0, progress - 0.78) * 3.5)


def draw_hands(key: str, w: int, h: int) -> Image.Image:
    group = key.split(".")[0]
    frame = int(key.split(".")[-1])
    p = Painter(w, h)

    def hand(cx: float, cy: float, tilt: float, sleeve_color: tuple[int, int, int, int], press: float = 0.0) -> None:
        # Sleeve/cuff from below.
        p.rrect(cx - 11, 4 + press, cx + 9, 23, 5, fill=sleeve_color, outline=INK, width=0.7)
        p.rrect(cx - 9, 3 + press, cx + 7, 14, 4, fill=PAPER)
        # Palm + tapping finger.
        p.ellipse(cx - 1, 11 + press, 11, 7.5, fill=SKIN, outline=SKIN_SHADE, width=0.7)
        p.rrect(cx - 9 + tilt, 2 + press, cx - 3 + tilt, 17 + press, 3.0, fill=SKIN, outline=SKIN_SHADE, width=0.6)
        p.rrect(cx - 8 + tilt, 2 + press + press * 2, cx - 4 + tilt, 9 + press + press * 2, 1.5, fill=(252, 220, 190, 255))

    if group == "handLeft":
        t = (frame - 1) / 5.0
        hand(34, 10 + math.sin(t * math.pi * 2) * 0.8, -2, CORAL)
    elif group == "handRight":
        t = (frame - 8) / 5.0
        hand(69, 10 + math.sin(t * math.pi * 2) * 0.8, 1, CORAL)
    elif group == "handEnter":
        t = (frame - 15) / 9.0
        press = max(0.0, math.sin(t * math.pi)) * 2.5
        hand(34, 10, -2, CORAL, press * 0.2)
        hand(69, 10, 1, CORAL, press * 0.2)
        p.rrect(49, 12 + press, 57, 22 + press, 3, fill=BRASS_LIGHT, outline=BRASS, width=0.6)
    elif group == "handSingleRight":
        t = (frame - 26) / 5.0
        press = max(0.0, math.sin(t * math.pi)) * 2.8
        hand(63, 9, 1, TEAL, press)
    elif group == "handSingleLeft":
        t = (frame - 33) / 5.0
        press = max(0.0, math.sin(t * math.pi)) * 2.8
        hand(40, 9, -2, TEAL, press)
    else:  # handSingleEnter
        t = (frame - 40) / 13.0
        press = max(0.0, math.sin(t * math.pi * 2)) * 3.0
        hand(52, 8, 0, TEAL, press)
        p.rrect(46, 13 + press, 58, 22 + press, 3, fill=BRASS_LIGHT, outline=BRASS, width=0.6)
    return p.finish()


def draw_character(key: str, w: int, h: int) -> Image.Image:
    group = key.split(".")[0]
    frame = int(key.split(".")[-1])
    p = Painter(w, h)
    cx = 117.5

    # Animation state parameters.
    bob = 0.0
    head_dx = 0.0
    head_dy = 0.0
    body_scale_y = 1.0
    arm_mode = "rest"
    arm_phase = 0.0
    eye_mode = "open"
    mouth_mode = "smile"
    cheek = False
    confetti = 0.0
    papers = 0.0

    if group == "characterNormal":
        t = (frame - 1) / 19.0
        bob = math.sin(t * math.tau) * 1.3
        eye_mode = "closed" if 13 <= frame <= 15 else "open"
    elif group == "characterCelebrate":
        t = (frame - 162) / 50.0
        bob = abs(math.sin(t * math.pi * 3.0)) * -14
        arm_mode = "up"
        arm_phase = t * math.pi * 6
        eye_mode = "happy"
        mouth_mode = "big"
        confetti = 0.6 + 0.4 * math.sin(t * math.pi)
    elif group == "characterRelaxed":
        t = (frame - 214) / 41.0
        bob = math.sin(t * math.tau) * 1.0
        head_dx = 5.0
        head_dy = 2.0
        arm_mode = "chin"
        eye_mode = "happy"
        mouth_mode = "smile"
    elif group == "characterAngry":
        t = (frame - 256) / 15.0
        head_dx = math.sin(t * math.pi * 6.0) * 3.0
        arm_mode = "fists"
        eye_mode = "angry"
        mouth_mode = "frown"
        cheek = True
    elif group == "characterLoseBend":
        t = (frame - 20) / 30.0
        head_dy = t * 34
        head_dx = t * 5
        bob = t * 10
        body_scale_y = 1.0 - t * 0.16
        arm_mode = "slump"
        eye_mode = "closed"
        mouth_mode = "frown"
    elif group in {"characterLoseThrow", "characterLoseThrowPapers"}:
        if group == "characterLoseThrow":
            t = (frame - 272) / 24.0
            arm_mode = "windup"
        else:
            t = (frame - 297) / 25.0
            arm_mode = "throw"
            papers = t * 0.9
        head_dx = -4.0 + t * 10
        bob = -t * 4
        eye_mode = "angry" if t < 0.6 else "closed"
        mouth_mode = "frown" if t < 0.7 else "big"

    # Body / torso: compact bust that ends just above the desk/typewriter
    # (the original character canvas had empty space below the torso).
    torso_top = 100 + bob
    torso_bottom = 132 + bob * 0.4
    torso_h = (torso_bottom - torso_top) * body_scale_y
    p.rrect(cx - 38, torso_top, cx + 38, torso_top + torso_h, 16, fill=TEAL_DARK, outline=INK, width=1.2)
    p.rrect(cx - 32, torso_top + 4, cx + 32, torso_top + torso_h, 13, fill=TEAL)
    # Sweater collar and scarf.
    p.polygon([(cx - 21, torso_top + 2), (cx, torso_top + 18), (cx + 21, torso_top + 2), (cx + 10, torso_top - 4), (cx - 10, torso_top - 4)], fill=CORAL, outline=INK)
    p.rrect(cx - 9, torso_top + 11, cx + 9, torso_top + 18, 4, fill=BRASS_LIGHT)
    # Buttons.
    for index in range(2):
        p.circle(cx, torso_top + 27 + index * 11, 2.0, fill=BRASS_LIGHT, outline=TEAL_DARK, width=0.6)

    # Arms (drawn behind/around body).
    def limb(shoulder_x: float, shoulder_y_: float, elbow_x: float, elbow_y: float, hand_x: float, hand_y: float) -> None:
        p.line([(shoulder_x, shoulder_y_), (elbow_x, elbow_y), (hand_x, hand_y)], INK, 15.0)
        p.line([(shoulder_x, shoulder_y_), (elbow_x, elbow_y), (hand_x, hand_y)], TEAL, 11.4)
        p.circle(hand_x, hand_y, 7.2, fill=SKIN, outline=SKIN_SHADE, width=1.0)

    sy = torso_top + 14
    if arm_mode == "rest":
        limb(cx - 31, sy, cx - 39, sy + 14, cx - 32, sy + 26)
        limb(cx + 31, sy, cx + 39, sy + 14, cx + 32, sy + 26)
    elif arm_mode == "up":
        left_dy = math.sin(arm_phase) * 7
        right_dy = math.sin(arm_phase + math.pi) * 7
        limb(cx - 31, sy, cx - 56, sy - 20, cx - 48, sy - 50 + left_dy)
        limb(cx + 31, sy, cx + 56, sy - 20, cx + 48, sy - 50 + right_dy)
    elif arm_mode == "chin":
        limb(cx - 31, sy, cx - 39, sy + 14, cx - 30, sy + 25)
        limb(cx + 31, sy, cx + 45, sy + 6, cx + 22, sy - 4)
    elif arm_mode == "fists":
        limb(cx - 31, sy, cx - 42, sy + 10, cx - 38, sy + 24)
        limb(cx + 31, sy, cx + 42, sy + 10, cx + 38, sy + 24)
    elif arm_mode == "slump":
        limb(cx - 31, sy, cx - 39, sy + 12, cx - 22, sy + 24 + bob * 0.3)
        limb(cx + 31, sy, cx + 39, sy + 12, cx + 22, sy + 24 + bob * 0.3)
    elif arm_mode == "windup":
        limb(cx - 31, sy, cx - 52, sy - 12 - t * 10, cx - 42, sy - 40 - t * 14)
        limb(cx + 31, sy, cx + 52, sy - 12 - t * 10, cx + 42, sy - 40 - t * 14)
    elif arm_mode == "throw":
        limb(cx - 31, sy, cx - 56, sy - 4 + t * 14, cx - 72, sy + 12 + t * 18)
        limb(cx + 31, sy, cx + 56, sy - 4 + t * 14, cx + 72, sy + 12 + t * 18)

    # Head.
    hx = cx + head_dx
    hy = 62 + bob + head_dy
    # Hair back + bun.
    p.circle(hx + 31, hy - 27, 15, fill=HAIR, outline=INK, width=1.0)
    p.ellipse(hx, hy - 6, 37, 39, fill=HAIR, outline=INK, width=1.2)
    p.ellipse(hx, hy - 18, 35, 25, fill=HAIR_LIGHT)
    # Face.
    p.ellipse(hx, hy + 3, 29, 32, fill=SKIN, outline=SKIN_SHADE, width=1.2)
    # Fringe.
    p.polygon([(hx - 26, hy - 15), (hx - 18, hy - 34), (hx + 2, hy - 38), (hx + 25, hy - 27), (hx + 28, hy - 12), (hx + 12, hy - 22), (hx - 2, hy - 14), (hx - 14, hy - 23)], fill=HAIR)
    # Blush / anger.
    if cheek:
        p.ellipse(hx - 19, hy + 13, 6, 3.5, fill=rgba(0xE86A5A, 170))
        p.ellipse(hx + 19, hy + 13, 6, 3.5, fill=rgba(0xE86A5A, 170))
    # Glasses + eyes.
    glass_x_l = hx - 13.5
    glass_x_r = hx + 13.5
    if eye_mode in {"open", "closed", "angry"}:
        p.circle(glass_x_l, hy + 2, 11.5, outline=BRASS, width=2.0)
        p.circle(glass_x_r, hy + 2, 11.5, outline=BRASS, width=2.0)
        p.line([(glass_x_l + 11, hy + 2), (glass_x_r - 11, hy + 2)], BRASS, 1.8)
        p.line([(hx - 25, hy - 1), (hx - 34, hy - 4)], BRASS, 1.5)
        p.line([(hx + 25, hy - 1), (hx + 34, hy - 4)], BRASS, 1.5)
        if eye_mode == "open":
            p.circle(glass_x_l, hy + 2, 2.4, fill=INK)
            p.circle(glass_x_r, hy + 2, 2.4, fill=INK)
            p.circle(glass_x_l - 0.8, hy + 1.2, 0.8, fill=WHITE)
            p.circle(glass_x_r - 0.8, hy + 1.2, 0.8, fill=WHITE)
        elif eye_mode == "closed":
            p.arc(glass_x_l, hy + 2, 4.5, 3.0, 10, 170, INK, 1.8)
            p.arc(glass_x_r, hy + 2, 4.5, 3.0, 10, 170, INK, 1.8)
        else:
            p.line([(glass_x_l - 5, hy - 3), (glass_x_l + 5, hy + 1)], INK, 2.0)
            p.line([(glass_x_r - 5, hy + 1), (glass_x_r + 5, hy - 3)], INK, 2.0)
            p.circle(glass_x_l + 1, hy + 3, 1.8, fill=INK)
            p.circle(glass_x_r - 1, hy + 3, 1.8, fill=INK)
    else:  # happy squint eyes, no heavy frames.
        p.arc(glass_x_l, hy + 3, 6.0, 4.5, 200, 340, INK, 2.2)
        p.arc(glass_x_r, hy + 3, 6.0, 4.5, 200, 340, INK, 2.2)
        p.line([(glass_x_l - 9, hy - 8), (glass_x_l + 9, hy - 8)], BRASS, 1.4)
        p.line([(glass_x_r - 9, hy - 8), (glass_x_r + 9, hy - 8)], BRASS, 1.4)
    # Mouth.
    if mouth_mode == "smile":
        p.arc(hx, hy + 16, 8, 5.5, 20, 160, rgba(0x7A2B22), 1.8)
    elif mouth_mode == "big":
        p.ellipse(hx, hy + 19, 9, 6.5, fill=rgba(0x7A2B22), outline=rgba(0x4A1712), width=0.8)
        p.ellipse(hx, hy + 21, 5.5, 3.0, fill=(232, 122, 110, 255))
    else:
        p.arc(hx, hy + 25, 8, 5, 200, 340, rgba(0x7A2B22), 1.8)
    # Nose.
    p.arc(hx, hy + 9, 3.0, 4.0, 20, 150, SKIN_SHADE, 1.0)

    # Confetti for celebrate.
    if confetti > 0:
        rng = random.Random(123)
        for index in range(14):
            color = [AMBER, CYAN, CORAL, BRASS_LIGHT][index % 4]
            x = cx + rng.uniform(-96, 96)
            y = hy + rng.uniform(-70, 40) + (1 - confetti) * 16
            p.rrect(x, y, x + 4.2, y + 2.2, 0.8, fill=color)

    # Thrown papers.
    if papers > 0:
        rng = random.Random(456)
        for index in range(1 + int(papers * 7)):
            x = cx + rng.uniform(-105, 105)
            y = hy - 20 + rng.uniform(-45, 15) - papers * 12
            p.rrect(x, y, x + rng.uniform(7, 14), y + rng.uniform(5, 9), 1.2, fill=PAPER, outline=rgba(0x9A7448), width=0.6)

    return p.finish()


def render_frame(key: str, width: int, height: int) -> Image.Image:
    if key in {"world.desk"}:
        return draw_desk(key, width, height)
    if key in {"world.typewriter"}:
        return draw_typewriter(key, width, height)
    group = key.split(".")[0]
    if group in {"towerGood", "towerBad"}:
        return draw_tower(key, width, height)
    if group in {"indicatorGood", "indicatorBad"}:
        return draw_indicator(key, width, height)
    if group in {"bonusPlane", "bonusBook", "bonusCrash"}:
        return draw_bonus(key, width, height)
    if group == "frostBurst":
        return draw_frost_burst(key, width, height)
    if group == "fireBurst":
        return draw_fire_burst(key, width, height)
    if group == "thawEffect":
        return draw_thaw_effect(key, width, height)
    if group == "paperFly":
        return draw_paper_fly(key, width, height)
    if group in {"handLeft", "handRight", "handEnter", "handSingleRight", "handSingleLeft", "handSingleEnter"}:
        return draw_hands(key, width, height)
    if group.startswith("character"):
        return draw_character(key, width, height)
    raise ValueError(f"Unknown sprite group for {key}")


def grid_columns(count: int, frame_w: int, frame_h: int, max_size: int) -> int:
    max_cols = max(1, max_size // frame_w)
    max_rows = max(1, max_size // frame_h)
    min_cols = math.ceil(count / max_rows)
    ideal = math.ceil(math.sqrt(count * frame_h / frame_w))
    return max(1, min(max_cols, max(min_cols, ideal)))


def main() -> None:
    layout = json.loads(LAYOUT.read_text(encoding="utf-8"))
    sheets: dict[str, dict] = layout["sheets"]
    frames: dict[str, dict] = layout["frames"]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for existing in OUT_DIR.iterdir():
        if existing.is_file():
            existing.unlink()

    # Map (sheet, frame index) -> key.
    frame_keys: dict[tuple[str, int], str] = {}
    for key, meta in frames.items():
        frame_keys[(meta["sheet"], meta["frame"])] = key

    only_sheets = set(sys.argv[1:])
    for sheet_name, sheet in sheets.items():
        if only_sheets and sheet_name not in only_sheets:
            continue
        fw = sheet["frameWidth"]
        fh = sheet["frameHeight"]
        count = sheet["frameCount"]
        out_fw = fw * PIXEL_SCALE
        out_fh = fh * PIXEL_SCALE
        cols = grid_columns(count, out_fw, out_fh, MAX_SHEET_SIZE)
        rows = math.ceil(count / cols)
        canvas = Image.new("RGBA", (cols * out_fw, rows * out_fh), (0, 0, 0, 0))
        for index in range(count):
            key = frame_keys.get((sheet_name, index))
            if key is None:
                raise ValueError(f"No sprite key mapped to {sheet_name} frame {index}")
            frame_img = render_frame(key, fw, fh)
            if frame_img.size != (out_fw, out_fh):
                raise ValueError(f"Unexpected generated size for {key}: {frame_img.size}")
            x = (index % cols) * out_fw
            y = (index // cols) * out_fh
            canvas.alpha_composite(frame_img, (x, y))
        palette = canvas.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        palette.save(OUT_DIR / f"{sheet_name}.png", optimize=True)
        print(f"{sheet_name}: {count} frames {cols}x{rows} ({canvas.width}x{canvas.height})")

    # Regenerate the typed sprite manifest from the clean layout spec.
    lines = [
        "// Auto-generated by scripts/generate-clean-sprites.py. Do not edit manually.",
        "",
        f"export const ORIGINAL_SPRITE_PIXEL_SCALE = {layout['pixelScale']};",
        "",
        "export interface OriginalSpriteSheet {",
        "  readonly file: string;",
        "  readonly frameWidth: number;",
        "  readonly frameHeight: number;",
        "  readonly frameCount: number;",
        "}",
        "",
        "export const ORIGINAL_SPRITE_SHEETS = {",
    ]
    for name, sheet in sheets.items():
        lines.append(
            f'  "{name}": {{ file: "sprites/sheets/{name}.png", frameWidth: {sheet["frameWidth"]}, frameHeight: {sheet["frameHeight"]}, frameCount: {sheet["frameCount"]} }},'
        )
    lines.extend(
        [
            "} as const satisfies Record<string, OriginalSpriteSheet>;",
            "",
            "export type OriginalSpriteSheetName = keyof typeof ORIGINAL_SPRITE_SHEETS;",
            "",
            "export interface OriginalSpriteFrame {",
            "  readonly sheet: OriginalSpriteSheetName;",
            "  readonly frame: number;",
            "  readonly width: number;",
            "  readonly height: number;",
            "  readonly offsetX: number;",
            "  readonly offsetY: number;",
            "}",
            "",
            "export const ORIGINAL_SPRITE_FRAMES = {",
        ]
    )
    for key, meta in frames.items():
        lines.append(
            f'  "{key}": {{ sheet: "{meta["sheet"]}", frame: {meta["frame"]}, width: {meta["width"]}, height: {meta["height"]}, offsetX: {meta["offsetX"]}, offsetY: {meta["offsetY"]} }},'
        )
    lines.extend(
        [
            "} as const satisfies Record<string, OriginalSpriteFrame>;",
            "",
            "export type OriginalSpriteName = keyof typeof ORIGINAL_SPRITE_FRAMES;",
            "",
        ]
    )
    GENERATED.write_text("\n".join(lines), encoding="utf-8")

    total_bytes = sum(path.stat().st_size for path in OUT_DIR.iterdir() if path.is_file())
    print(f"Wrote {len(list(OUT_DIR.glob('*.png')))} sheets, {total_bytes / 1024 / 1024:.2f} MB")


if __name__ == "__main__":
    main()
