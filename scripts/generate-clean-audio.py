#!/usr/bin/env python3
"""Generate original, procedurally synthesized audio for Typewright.

Clean-room replacement for all copyrighted game audio: 7 looping music tracks
and 30 sound effects, synthesized with only the Python standard library
(``wave``, ``math``, ``struct``, ``random``, ``array``, ``pathlib``).

Usage:
    python scripts/generate-clean-audio.py          # generate WAVs + TS manifest
    python scripts/generate-clean-audio.py --check  # validate existing output

Output:
    public/assets/classic/sounds/*.wav              # 22050 Hz, 16-bit PCM mono
    src/game/assets/generated/originalSounds.generated.ts

Everything is deterministic: each cue uses a fixed-seed PRNG.
"""

from __future__ import annotations

import math
import random
import re
import sys
import wave
from array import array
from pathlib import Path

SR = 22050
ROOT = Path(__file__).resolve().parent.parent
SOUNDS_DIR = ROOT / "public" / "assets" / "classic" / "sounds"
TS_OUT = ROOT / "src" / "game" / "assets" / "generated" / "originalSounds.generated.ts"

# ---------------------------------------------------------------------------
# Wavetables (single-cycle, linear interpolation)
# ---------------------------------------------------------------------------

TABLE_SIZE = 2048
TABLE_MASK = TABLE_SIZE - 1


def _make_table(harmonics: list[tuple[float, float]]) -> list[float]:
    # harmonics: (harmonic_number, amplitude)
    norm = sum(abs(a) for _, a in harmonics) or 1.0
    table = []
    for i in range(TABLE_SIZE):
        t = 2.0 * math.pi * i / TABLE_SIZE
        v = 0.0
        for k, a in harmonics:
            v += a * math.sin(k * t)
        table.append(v / norm)
    return table


def _harmonic_series(limit: int, amp_fn) -> list[tuple[float, float]]:
    return [(float(k), amp_fn(k)) for k in range(1, limit + 1) if amp_fn(k) != 0.0]


TABLES = {
    "sine": _make_table([(1.0, 1.0)]),
    "soft": _make_table([(1.0, 1.0), (2.0, 0.35), (3.0, 0.12)]),
    "warm": _make_table([(1.0, 1.0), (2.0, 0.5), (3.0, 0.25), (4.0, 0.12), (5.0, 0.06)]),
    "organ": _make_table([(1.0, 1.0), (2.0, 0.5), (4.0, 0.28), (6.0, 0.1)]),
    "saw": _make_table(_harmonic_series(12, lambda k: 1.0 / k)),
    "square": _make_table(_harmonic_series(15, lambda k: (1.0 / k) if k % 2 else 0.0)),
    "tri": _make_table(_harmonic_series(13, lambda k: ((-1.0) ** ((k - 1) // 2)) / (k * k) if k % 2 else 0.0)),
    "lead": _make_table(_harmonic_series(11, lambda k: (1.0 / k) if k % 2 else 0.25 / k)),
    "bell": _make_table([(1.0, 1.0), (2.0, 0.45), (3.0, 0.22), (4.0, 0.12), (5.0, 0.07)]),
    "glass": _make_table([(1.0, 1.0), (3.0, 0.32), (5.0, 0.14), (7.0, 0.05)]),
}

# ---------------------------------------------------------------------------
# Core synthesis helpers
# ---------------------------------------------------------------------------


def hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_tone(
    buf: list[float],
    start: float,
    dur: float,
    freq: float,
    amp: float,
    table: list[float],
    *,
    attack: float = 0.005,
    release: float = 0.03,
    decay: float = 0.0,
    sustain: float = 1.0,
    vibrato: float = 0.0,
    vib_rate: float = 5.5,
    slide: float = 1.0,
) -> None:
    """Add a wavetable tone with linear attack/release and optional decay,
    vibrato (fractional depth) and exponential pitch slide (end/start ratio)."""
    n0 = int(round(start * SR))
    n = int(round(dur * SR))
    if n0 < 0:
        n += n0
        n0 = 0
    if n0 >= len(buf) or n <= 0:
        return
    if n0 + n > len(buf):
        n = len(buf) - n0
    if n <= 0:
        return
    att = max(1, min(n, int(attack * SR)))
    rel = max(1, min(n, int(release * SR)))
    phase = 0.0
    inc = freq / SR
    two_pi = 2.0 * math.pi
    decay_samples = decay * SR
    for i in range(n):
        if i < att:
            e = i / att
        else:
            if decay > 0.0:
                e = sustain + (1.0 - sustain) * math.exp(-3.5 * (i - att) / decay_samples)
            else:
                e = 1.0
        if i >= n - rel:
            e *= (n - i) / rel
        f = inc
        if slide != 1.0:
            f *= slide ** (i / n)
        if vibrato:
            f *= 1.0 + vibrato * math.sin(two_pi * vib_rate * (i / SR))
        phase += f
        if phase >= 1.0:
            phase -= int(phase)
        p = phase * TABLE_SIZE
        idx = int(p)
        frac = p - idx
        a = table[idx & TABLE_MASK]
        b = table[(idx + 1) & TABLE_MASK]
        buf[n0 + i] += amp * e * (a + (b - a) * frac)


def _noise_sample(color: str, x: float, state: list[float]) -> float:
    if color == "white":
        return x
    if color == "bright":
        state[0] += 0.45 * (x - state[0])
        return (x - state[0]) * 1.4
    if color == "dark":
        state[0] += 0.10 * (x - state[0])
        return state[0] * 2.2
    # band-pass (mid focused)
    state[0] += 0.35 * (x - state[0])
    state[1] += 0.07 * (state[0] - state[1])
    return (state[0] - state[1]) * 2.2


def add_noise(
    buf: list[float],
    start: float,
    dur: float,
    amp: float,
    rng: random.Random,
    *,
    attack: float = 0.002,
    release: float = 0.02,
    decay: float = 0.0,
    sustain: float = 1.0,
    color: str = "white",
) -> None:
    n0 = int(round(start * SR))
    n = int(round(dur * SR))
    if n0 < 0:
        n += n0
        n0 = 0
    if n0 >= len(buf) or n <= 0:
        return
    if n0 + n > len(buf):
        n = len(buf) - n0
    if n <= 0:
        return
    att = max(1, min(n, int(attack * SR)))
    rel = max(1, min(n, int(release * SR)))
    decay_samples = decay * SR
    state = [0.0, 0.0]
    for i in range(n):
        y = _noise_sample(color, rng.uniform(-1.0, 1.0), state)
        if i < att:
            e = i / att
        else:
            if decay > 0.0:
                e = sustain + (1.0 - sustain) * math.exp(-3.5 * (i - att) / decay_samples)
            else:
                e = 1.0
        if i >= n - rel:
            e *= (n - i) / rel
        buf[n0 + i] += amp * e * y


def add_swell_noise(
    buf: list[float],
    start: float,
    dur: float,
    amp: float,
    rng: random.Random,
    *,
    color: str = "band",
    peak_at: float = 0.45,
) -> None:
    """Noise with a smooth swell envelope that peaks at ``peak_at`` (0..1)."""
    n0 = int(round(start * SR))
    n = int(round(dur * SR))
    if n0 < 0:
        n += n0
        n0 = 0
    if n0 >= len(buf) or n <= 0:
        return
    if n0 + n > len(buf):
        n = len(buf) - n0
    if n <= 0:
        return
    state = [0.0, 0.0]
    half_pi = 0.5 * math.pi
    for i in range(n):
        t = i / n
        y = _noise_sample(color, rng.uniform(-1.0, 1.0), state)
        if t < peak_at:
            e = math.sin(half_pi * t / peak_at) ** 2
        else:
            e = math.cos(half_pi * (t - peak_at) / (1.0 - peak_at)) ** 2
        buf[n0 + i] += amp * e * y


# ---------------------------------------------------------------------------
# Drums / percussion
# ---------------------------------------------------------------------------


def add_kick(buf, start, amp, *, dur=0.2, f0=120.0, f1=46.0):
    add_tone(
        buf, start, dur, f0, amp, TABLES["sine"],
        attack=0.001, release=0.04, decay=0.065, sustain=0.0, slide=f1 / f0,
    )


def add_snare(buf, start, amp, rng, *, dur=0.16):
    add_noise(
        buf, start, dur, amp, rng,
        color="bright", attack=0.001, release=0.03, decay=0.055, sustain=0.0,
    )
    add_tone(
        buf, start, 0.09, 195.0, amp * 0.55, TABLES["sine"],
        attack=0.001, release=0.02, decay=0.035, sustain=0.0,
    )


def add_hat(buf, start, amp, rng, *, open_=False):
    dur = 0.16 if open_ else 0.05
    decay = 0.055 if open_ else 0.014
    add_noise(
        buf, start, dur, amp, rng,
        color="bright", attack=0.0005, release=0.012, decay=decay, sustain=0.0,
    )


def add_clap(buf, start, amp, rng):
    for off in (0.0, 0.011, 0.024):
        add_noise(
            buf, start + off, 0.11, amp * 0.7, rng,
            color="band", attack=0.0005, release=0.02, decay=0.045, sustain=0.0,
        )


def add_tick(buf, start, amp, freq=900.0, dur=0.035):
    add_tone(
        buf, start, dur, freq, amp, TABLES["sine"],
        attack=0.0008, release=0.01, decay=0.012, sustain=0.0,
    )
    add_tone(
        buf, start, dur, freq * 2.01, amp * 0.3, TABLES["sine"],
        attack=0.0008, release=0.01, decay=0.006, sustain=0.0,
    )


def add_tom(buf, start, amp, f0=100.0, f1=55.0, dur=0.24):
    add_tone(
        buf, start, dur, f0, amp, TABLES["sine"],
        attack=0.001, release=0.05, decay=0.09, sustain=0.0, slide=f1 / f0,
    )


# ---------------------------------------------------------------------------
# Music helpers
# ---------------------------------------------------------------------------

QUALITIES = {
    "maj": (0, 4, 7),
    "min": (0, 3, 7),
    "maj7": (0, 4, 7, 11),
    "min7": (0, 3, 7, 10),
    "dom7": (0, 4, 7, 10),
}


def chord_notes(root: int, quality: str) -> list[int]:
    return [root + 12 + i for i in QUALITIES[quality]]


def strum(buf, start, notes, dur, amp, table, spread=0.012, **kwargs):
    for i, n in enumerate(notes):
        add_tone(buf, start + i * spread, dur, hz(n), amp, table, **kwargs)


def fold_loop(buf: list[float], loop_len: int, fade_in=0.003, fade_out=0.008) -> list[float]:
    for i in range(loop_len, len(buf)):
        buf[i - loop_len] += buf[i]
    out = buf[:loop_len]
    fade_edges(out, fade_in, fade_out)
    return out


def fade_edges(buf: list[float], fade_in=0.004, fade_out=0.02) -> None:
    a = min(len(buf) // 2, int(fade_in * SR))
    if a > 0:
        for i in range(a):
            buf[i] *= i / a
    b = min(len(buf) // 2, int(fade_out * SR))
    if b > 0:
        for i in range(b):
            buf[-1 - i] *= i / b


def finalize(buf: list[float], peak: float = 0.82, soft: bool = False, drive: float = 1.5) -> list[float]:
    """Optional gentle tanh saturation, then peak-normalize to ``peak``."""
    if soft:
        m = max(abs(v) for v in buf) or 1.0
        k = drive / m
        for i in range(len(buf)):
            buf[i] = math.tanh(buf[i] * k)
    m = max(abs(v) for v in buf) or 1.0
    scale = peak / m
    for i in range(len(buf)):
        buf[i] *= scale
    return buf


# ---------------------------------------------------------------------------
# Music tracks (original compositions, 22050 Hz mono)
# ---------------------------------------------------------------------------


def compose_menu() -> list[float]:
    """Light, bouncy menu loop in C major, 120 BPM, 4 bars (8.0 s)."""
    rng = random.Random(101)
    bpm = 120.0
    beat = 60.0 / bpm
    bars = 4
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    prog = [(48, "maj"), (45, "min"), (41, "maj"), (43, "maj")]
    melodies = [
        [(0.5, 0.5, 76), (1.0, 0.5, 79), (1.5, 0.5, 76), (2.5, 0.5, 72), (3.0, 0.5, 74), (3.5, 0.5, 76)],
        [(0.5, 0.5, 72), (1.0, 0.5, 76), (1.5, 0.5, 81), (2.5, 1.0, 79), (3.5, 0.5, 76)],
        [(0.5, 0.5, 77), (1.0, 0.5, 81), (1.5, 0.5, 77), (2.5, 0.5, 79), (3.0, 0.5, 76), (3.5, 0.5, 74)],
        [(0.5, 0.5, 74), (1.0, 0.5, 79), (1.5, 1.0, 83), (2.5, 0.5, 81), (3.0, 0.5, 79), (3.5, 0.5, 74)],
    ]
    for bar, (root, quality) in enumerate(prog):
        t0 = bar * 4 * beat
        chord = chord_notes(root, quality)
        # gentle pad bed
        for n in chord:
            add_tone(buf, t0, 4 * beat, hz(n), 0.022, TABLES["warm"],
                     attack=0.25, release=0.3, decay=0.8, sustain=0.75)
        # oom-pah bass
        for off, dur_b, interval in [(0, 0.85, 0), (1.5, 0.45, 0), (2, 0.85, 0), (3.5, 0.45, 7)]:
            add_tone(buf, t0 + off * beat, dur_b * beat, hz(root + interval), 0.20, TABLES["warm"],
                     attack=0.006, release=0.06, decay=0.35, sustain=0.45)
        # offbeat chord stabs
        for off in (0.5, 1.5, 2.5, 3.5):
            strum(buf, t0 + off * beat, chord, 0.28 * beat, 0.075, TABLES["soft"], spread=0.012,
                  attack=0.004, release=0.05, decay=0.14, sustain=0.12)
        # bouncy melody (soft pluck + octave sparkle)
        for off, dur_b, note in melodies[bar]:
            add_tone(buf, t0 + off * beat, dur_b * beat * 1.6, hz(note), 0.13, TABLES["soft"],
                     attack=0.004, release=0.08, decay=0.22, sustain=0.25, vibrato=0.004)
            add_tone(buf, t0 + off * beat, dur_b * beat * 1.1, hz(note + 12), 0.035, TABLES["sine"],
                     attack=0.004, release=0.08, decay=0.15, sustain=0.1)
        # light percussion
        for e in range(8):
            tt = t0 + e * 0.5 * beat
            add_hat(buf, tt, 0.055 if e % 2 else 0.028, rng)
        add_kick(buf, t0, 0.24, dur=0.2, f0=110.0, f1=48.0)
        add_kick(buf, t0 + 2 * beat, 0.20, dur=0.2, f0=110.0, f1=48.0)
        add_tick(buf, t0 + 1.25 * beat, 0.04, 760.0)
        add_tick(buf, t0 + 3.25 * beat, 0.035, 620.0)
    return finalize(fold_loop(buf, loop_len), 0.84)


def compose_level1() -> list[float]:
    """Upbeat level 1 loop in C major, 126 BPM, 6 bars (11.43 s)."""
    rng = random.Random(202)
    bpm = 126.0
    beat = 60.0 / bpm
    bars = 6
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    prog = [(48, "maj"), (43, "maj"), (45, "min"), (41, "maj"), (48, "maj"), (43, "maj")]
    melodies = [
        [(0, 1, 76), (1, 0.5, 79), (1.5, 0.5, 76), (2, 1, 72), (3, 1, 74)],
        [(0, 1, 74), (1, 0.5, 79), (1.5, 0.5, 74), (2, 1, 71), (3, 1, 74)],
        [(0, 1, 76), (1, 0.5, 81), (1.5, 0.5, 79), (2, 1, 76), (3, 1, 72)],
        [(0, 1, 77), (1, 0.5, 81), (1.5, 0.5, 79), (2, 0.5, 77), (2.5, 0.5, 76), (3, 1, 74)],
        [(0, 0.5, 72), (0.5, 0.5, 76), (1, 1, 79), (2, 0.5, 76), (2.5, 0.5, 79), (3, 1, 84)],
        [(0, 1.5, 83), (1.5, 0.5, 79), (2, 1, 74), (3, 0.5, 71), (3.5, 0.5, 74)],
    ]
    bass_offsets = [0, 0, 12, 0, 0, 12, 0, 7]
    for bar, (root, quality) in enumerate(prog):
        t0 = bar * 4 * beat
        chord = chord_notes(root, quality)
        # eighth-note bass
        for e, off in enumerate(bass_offsets):
            add_tone(buf, t0 + e * 0.5 * beat, 0.42 * beat, hz(root + off), 0.22, TABLES["warm"],
                     attack=0.004, release=0.04, decay=0.12, sustain=0.4)
        # bright eighth-note arpeggio
        arp = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[1] + 12,
               chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24]
        for e, note in enumerate(arp):
            add_tone(buf, t0 + e * 0.5 * beat, 0.44 * beat, hz(note), 0.085, TABLES["soft"],
                     attack=0.004, release=0.04, decay=0.1, sustain=0.15)
        # light pad
        for n in chord:
            add_tone(buf, t0, 4 * beat, hz(n), 0.018, TABLES["warm"],
                     attack=0.2, release=0.25, decay=0.7, sustain=0.7)
        # lead melody
        for off, dur_b, note in melodies[bar]:
            add_tone(buf, t0 + off * beat, dur_b * beat * 0.95, hz(note), 0.125, TABLES["soft"],
                     attack=0.008, release=0.07, decay=0.2, sustain=0.6, vibrato=0.006)
        # drums
        add_kick(buf, t0, 0.27, dur=0.2, f0=120.0, f1=46.0)
        add_kick(buf, t0 + 1.5 * beat, 0.18, dur=0.18, f0=110.0, f1=48.0)
        add_kick(buf, t0 + 2 * beat, 0.25, dur=0.2, f0=120.0, f1=46.0)
        add_snare(buf, t0 + 1 * beat, 0.18, rng)
        add_snare(buf, t0 + 3 * beat, 0.2, rng)
        for e in range(8):
            if e == 7 and bar % 2 == 1:
                add_hat(buf, t0 + e * 0.5 * beat, 0.065, rng, open_=True)
            else:
                add_hat(buf, t0 + e * 0.5 * beat, 0.06 if e % 2 else 0.03, rng)
    return finalize(fold_loop(buf, loop_len), 0.85)


def compose_level2() -> list[float]:
    """Higher-energy level 2 loop in A minor, 148 BPM, 6 bars (9.73 s)."""
    rng = random.Random(303)
    bpm = 148.0
    beat = 60.0 / bpm
    bars = 6
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    prog = [(45, "min"), (41, "maj"), (48, "maj"), (43, "maj"), (50, "min"), (40, "maj")]
    melodies = [
        [(0, .5, 76), (.5, .5, 81), (1, .5, 79), (1.5, .5, 76), (2, .75, 72), (2.75, .25, 74), (3, .5, 76), (3.5, .5, 79)],
        [(0, .5, 77), (.5, .5, 81), (1, .5, 84), (1.5, .5, 81), (2, 1, 79), (3, .5, 77), (3.5, .5, 76)],
        [(0, .5, 76), (.5, .5, 79), (1, .5, 84), (1.5, .5, 79), (2, .75, 76), (2.75, .25, 74), (3, .5, 72), (3.5, .5, 74)],
        [(0, .5, 74), (.5, .5, 79), (1, .5, 83), (1.5, .5, 79), (2, 1, 74), (3, 1, 71)],
        [(0, .5, 77), (.5, .5, 81), (1, .5, 86), (1.5, .5, 81), (2, .75, 77), (2.75, .25, 76), (3, .5, 74), (3.5, .5, 77)],
        [(0, .5, 80), (.5, .5, 83), (1, .5, 88), (1.5, .5, 83), (2, 1, 80), (3, .5, 83), (3.5, .5, 80)],
    ]
    bass_offsets = [0, 0, 12, 0, 0, 12, 0, 12]
    for bar, (root, quality) in enumerate(prog):
        t0 = bar * 4 * beat
        chord = chord_notes(root, quality)
        # pumping bass
        for e, off in enumerate(bass_offsets):
            add_tone(buf, t0 + e * 0.5 * beat, 0.42 * beat, hz(root + off), 0.23, TABLES["warm"],
                     attack=0.004, release=0.04, decay=0.1, sustain=0.35)
        # offbeat chord stabs
        for off in (0.5, 1.5, 2.5, 3.5):
            strum(buf, t0 + off * beat, chord, 0.24 * beat, 0.062, TABLES["soft"], spread=0.008,
                  attack=0.003, release=0.04, decay=0.11, sustain=0.1)
        # sparkle arpeggio
        arp = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[1] + 12,
               chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24]
        for e, note in enumerate(arp):
            add_tone(buf, t0 + e * 0.5 * beat, 0.42 * beat, hz(note), 0.06, TABLES["soft"],
                     attack=0.003, release=0.04, decay=0.09, sustain=0.12)
        # lead melody
        for off, dur_b, note in melodies[bar]:
            add_tone(buf, t0 + off * beat, dur_b * beat * 0.92, hz(note), 0.11, TABLES["lead"],
                     attack=0.005, release=0.05, decay=0.16, sustain=0.5, vibrato=0.007)
        # four-on-the-floor drums
        for b in range(4):
            add_kick(buf, t0 + b * beat, 0.28, dur=0.2, f0=130.0, f1=46.0)
        add_clap(buf, t0 + 1 * beat, 0.17, rng)
        add_clap(buf, t0 + 3 * beat, 0.19, rng)
        for e in range(16):
            tt = t0 + e * 0.25 * beat
            if e % 4 == 2:
                add_hat(buf, tt, 0.07, rng, open_=True)
            elif e % 2 == 0:
                add_hat(buf, tt, 0.03, rng)
            else:
                add_hat(buf, tt, 0.024, rng)
    return finalize(fold_loop(buf, loop_len), 0.85)


def compose_level3() -> list[float]:
    """Driving, fast level 3 loop in E minor, 172 BPM, 8 bars (11.16 s)."""
    rng = random.Random(404)
    bpm = 172.0
    beat = 60.0 / bpm
    bars = 8
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    prog = [
        (40, "min"), (36, "maj"), (43, "maj"), (38, "maj"),
        (40, "min"), (36, "maj"), (45, "min"), (47, "maj"),
    ]
    melodies = [
        [(0, .5, 76), (.5, .5, 79), (1, .5, 83), (1.5, .5, 83), (2, .5, 83), (2.5, .5, 79), (3, .5, 76), (3.5, .5, 79)],
        [(0, .5, 76), (.5, .5, 79), (1, .5, 84), (1.5, .5, 84), (2, .5, 84), (2.5, .5, 79), (3, .5, 76), (3.5, .5, 79)],
        [(0, .5, 79), (.5, .5, 83), (1, .5, 86), (1.5, .5, 86), (2, .5, 86), (2.5, .5, 83), (3, .5, 79), (3.5, .5, 83)],
        [(0, .5, 81), (.5, .5, 86), (1, .5, 86), (1.5, .5, 81), (2, .5, 78), (2.5, .5, 81), (3, .5, 86), (3.5, .5, 81)],
        [(0, .25, 76), (.25, .25, 79), (.5, .25, 83), (.75, .25, 79), (1, .5, 83), (1.5, .5, 88), (2, .5, 86), (2.5, .5, 83), (3, .5, 79), (3.5, .5, 76)],
        [(0, .5, 79), (.5, .5, 84), (1, .5, 88), (1.5, .5, 84), (2, .5, 79), (2.5, .5, 76), (3, .5, 79), (3.5, .5, 84)],
        [(0, .5, 81), (.5, .5, 84), (1, .5, 88), (1.5, .5, 84), (2, .5, 81), (2.5, .5, 76), (3, .5, 81), (3.5, .5, 84)],
        [(0, .5, 83), (.5, .5, 87), (1, .5, 90), (1.5, .5, 87), (2, .5, 83), (2.5, .5, 80), (3, .5, 83), (3.5, .5, 87)],
    ]
    bass_offsets = [0, 0, 12, 0, 0, 12, 0, 12]
    arp_idx = [0, 2, 1, 2, 0, 2, 1, 3]
    for bar, (root, quality) in enumerate(prog):
        t0 = bar * 4 * beat
        chord = chord_notes(root, quality)
        # driving eighth-note bass
        for e, off in enumerate(bass_offsets):
            add_tone(buf, t0 + e * 0.5 * beat, 0.42 * beat, hz(root + off), 0.23, TABLES["warm"],
                     attack=0.003, release=0.035, decay=0.09, sustain=0.45)
        # offbeat stabs
        for off in (0.5, 1.5, 2.5, 3.5):
            strum(buf, t0 + off * beat, chord, 0.22 * beat, 0.055, TABLES["soft"], spread=0.006,
                  attack=0.003, release=0.035, decay=0.09, sustain=0.1)
        # fast arpeggio
        for e, idx in enumerate(arp_idx):
            note = chord[0] + 24 if idx == 3 else chord[idx] + 12
            add_tone(buf, t0 + e * 0.5 * beat, 0.4 * beat, hz(note), 0.052, TABLES["soft"],
                     attack=0.003, release=0.03, decay=0.07, sustain=0.1)
        # lead melody
        for off, dur_b, note in melodies[bar]:
            add_tone(buf, t0 + off * beat, dur_b * beat * 0.9, hz(note), 0.115, TABLES["lead"],
                     attack=0.004, release=0.045, decay=0.14, sustain=0.55, vibrato=0.008)
        # drums
        for b in range(4):
            add_kick(buf, t0 + b * beat, 0.28, dur=0.18, f0=135.0, f1=46.0)
        add_snare(buf, t0 + 1 * beat, 0.2, rng, dur=0.14)
        add_snare(buf, t0 + 3 * beat, 0.22, rng, dur=0.14)
        for e in range(16):
            tt = t0 + e * 0.25 * beat
            if e % 4 == 2:
                add_hat(buf, tt, 0.065, rng, open_=True)
            elif e % 2 == 0:
                add_hat(buf, tt, 0.032, rng)
            else:
                add_hat(buf, tt, 0.022, rng)
        if bar == 4:
            add_swell_noise(buf, t0 - 0.3, 0.6, 0.16, rng, color="bright", peak_at=0.7)
    return finalize(fold_loop(buf, loop_len), 0.86)


def compose_ice_slow() -> list[float]:
    """Calm, mellow ice/slow-power loop in F major, 84 BPM, 4 bars (11.43 s)."""
    rng = random.Random(505)
    bpm = 84.0
    beat = 60.0 / bpm
    bars = 4
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    prog = [(41, "maj7"), (38, "min7"), (46, "maj7"), (48, "maj")]
    melodies = [
        [(0, 76), (1.5, 77), (2.5, 81), (3.5, 79)],
        [(0.5, 77), (1.5, 74), (2.5, 72), (3.5, 74)],
        [(0, 74), (1.5, 77), (2.5, 81), (3.5, 74)],
        [(0.5, 76), (1.5, 79), (2.5, 76), (3.5, 72)],
    ]
    for bar, (root, quality) in enumerate(prog):
        t0 = bar * 4 * beat
        chord = chord_notes(root, quality)
        # soft, slowly breathing pad (two slightly detuned layers)
        for n in chord:
            add_tone(buf, t0, 4.4 * beat, hz(n), 0.05, TABLES["warm"],
                     attack=0.5, release=0.9, decay=1.3, sustain=0.8)
            add_tone(buf, t0, 4.4 * beat, hz(n) * 1.003, 0.022, TABLES["soft"],
                     attack=0.6, release=0.9, decay=1.5, sustain=0.8)
            add_tone(buf, t0 + 0.02, 4.3 * beat, hz(n + 12), 0.018, TABLES["sine"],
                     attack=0.7, release=0.9, decay=1.6, sustain=0.75, vibrato=0.003)
        # mellow bass
        add_tone(buf, t0, 1.9 * beat, hz(root), 0.17, TABLES["soft"],
                 attack=0.03, release=0.15, decay=0.8, sustain=0.5)
        add_tone(buf, t0 + 2 * beat, 1.6 * beat, hz(root + 7), 0.12, TABLES["soft"],
                 attack=0.03, release=0.15, decay=0.7, sustain=0.45)
        add_tone(buf, t0 + 3.5 * beat, 0.45 * beat, hz(root), 0.08, TABLES["soft"],
                 attack=0.02, release=0.08, decay=0.3, sustain=0.3)
        # sparse bell melody
        for off, note in melodies[bar]:
            add_tone(buf, t0 + off * beat, 1.3 * beat, hz(note), 0.11, TABLES["bell"],
                     attack=0.004, release=0.4 * beat, decay=0.55, sustain=0.0)
            add_tone(buf, t0 + off * beat, 1.0 * beat, hz(note), 0.06, TABLES["sine"],
                     attack=0.004, release=0.3 * beat, decay=0.45, sustain=0.0)
        # gentle water-drop pulse on the offbeats
        for i, off in enumerate((0.5, 1.5, 2.5, 3.5)):
            add_tone(buf, t0 + off * beat, 0.09, 660.0 if i % 2 == 0 else 880.0, 0.03, TABLES["sine"],
                     attack=0.003, release=0.02, decay=0.035, sustain=0.0)
    # a few high airy shimmer notes
    for off, note in [(0.0, 96), (3.0, 93), (8.0, 98), (11.0, 96)]:
        add_tone(buf, off * beat, 1.5 * beat, hz(note), 0.018, TABLES["sine"],
                 attack=0.15, release=0.5, decay=0.7, sustain=0.0, vibrato=0.004)
    return finalize(fold_loop(buf, loop_len, 0.01, 0.02), 0.82)


def compose_tense() -> list[float]:
    """Tense 'about to lose' loop in D minor, 150 BPM, 6 bars (9.6 s)."""
    rng = random.Random(606)
    bpm = 150.0
    beat = 60.0 / bpm
    bars = 6
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    prog = [(38, "min"), (46, "maj"), (43, "min"), (45, "maj"), (38, "min"), (45, "maj")]
    melodies = [
        [(0, .5, 74), (.5, .5, 77), (1, .5, 74), (1.5, .5, 75), (2, .5, 74), (2.5, .5, 69), (3, .5, 74), (3.5, .5, 77)],
        [(0, .5, 74), (.5, .5, 77), (1, .5, 82), (1.5, .5, 81), (2, .5, 77), (2.5, .5, 74), (3, .5, 77), (3.5, .5, 75)],
        [(0, .5, 74), (.5, .5, 79), (1, .5, 82), (1.5, .5, 81), (2, .5, 79), (2.5, .5, 74), (3, .5, 79), (3.5, .5, 77)],
        [(0, .5, 76), (.5, .5, 81), (1, .5, 85), (1.5, .5, 81), (2, .5, 76), (2.5, .5, 73), (3, .5, 76), (3.5, .5, 81)],
        [(0, .5, 74), (.5, .5, 77), (1, .5, 74), (1.5, .5, 75), (2, .5, 74), (2.5, .5, 69), (3, .5, 74), (3.5, .5, 77)],
        [(0, .5, 76), (.5, .5, 81), (1, .5, 85), (1.5, .5, 85), (2, .5, 88), (2.5, .5, 85), (3, .5, 81), (3.5, .5, 76)],
    ]
    for bar, (root, quality) in enumerate(prog):
        t0 = bar * 4 * beat
        chord = chord_notes(root, quality)
        # pulsing low ostinato bass
        for e in range(8):
            off = 1 if e == 7 and bar in (3, 5) else 0
            add_tone(buf, t0 + e * 0.5 * beat, 0.42 * beat, hz(root + off), 0.21, TABLES["warm"],
                     attack=0.004, release=0.04, decay=0.1, sustain=0.35)
        # sustained strings + dissonant minor-second cluster
        for n in chord:
            add_tone(buf, t0, 4.1 * beat, hz(n), 0.036, TABLES["warm"],
                     attack=0.12, release=0.2, decay=1.2, sustain=0.8)
        add_tone(buf, t0, 4.1 * beat, hz(chord[-1] + 1), 0.02, TABLES["soft"],
                 attack=0.3, release=0.3, decay=1.4, sustain=0.8, vibrato=0.008, vib_rate=4.5)
        # stabbed chords
        for off in (0.0, 2.5):
            strum(buf, t0 + off * beat, chord, 0.35 * beat, 0.052, TABLES["organ"], spread=0.007,
                  attack=0.004, release=0.05, decay=0.12, sustain=0.1)
        # anxious melody
        for off, dur_b, note in melodies[bar]:
            add_tone(buf, t0 + off * beat, dur_b * beat * 0.95, hz(note), 0.085, TABLES["lead"],
                     attack=0.004, release=0.05, decay=0.14, sustain=0.35, vibrato=0.012, vib_rate=7.0)
        # ticking clock + toms
        for b in range(4):
            add_tick(buf, t0 + b * beat, 0.06 if b % 2 == 0 else 0.042, 1500.0 if b % 2 == 0 else 1150.0, dur=0.03)
        for e in range(4):
            add_tick(buf, t0 + (e + 0.5) * beat, 0.018, 1900.0, dur=0.02)
        add_kick(buf, t0, 0.25, dur=0.22, f0=115.0, f1=42.0)
        add_kick(buf, t0 + 2 * beat, 0.22, dur=0.22, f0=115.0, f1=42.0)
        add_tom(buf, t0 + 1.5 * beat, 0.16, f0=105.0, f1=58.0)
        add_tom(buf, t0 + 3.5 * beat, 0.18, f0=95.0, f1=52.0)
    # rising siren phrases to heighten danger
    add_tone(buf, 16 * beat, 4 * beat, 280.0, 0.045, TABLES["lead"],
             attack=0.3, release=0.2, decay=0.0, sustain=1.0, vibrato=0.02, vib_rate=6.0, slide=2.0)
    add_tone(buf, 22 * beat, 2 * beat, 400.0, 0.04, TABLES["lead"],
             attack=0.15, release=0.15, decay=0.0, sustain=1.0, vibrato=0.02, vib_rate=7.0, slide=2.0)
    return finalize(fold_loop(buf, loop_len), 0.84)


def compose_game_over() -> list[float]:
    """Sad, descending 'you lose' loop in C major, 84 BPM, 4 bars (11.43 s)."""
    rng = random.Random(707)
    bpm = 84.0
    beat = 60.0 / bpm
    bars = 4
    loop_len = int(round(bars * 4 * beat * SR))
    buf = [0.0] * (loop_len + int(2.5 * SR))
    # (bass note, chord voicing) - descending bass line C - B - A - F
    prog = [
        (48, [60, 64, 67, 71]),
        (47, [55, 59, 62, 67]),
        (45, [57, 60, 64, 67]),
        (41, [53, 57, 60, 64]),
    ]
    melodies = [
        [(0, 1, 79), (1, 1, 76), (2, 1, 74), (3, 1, 72)],
        [(0, 1, 71), (1, 1, 74), (2, 1.5, 71), (3.5, 0.5, 69)],
        [(0, 1, 72), (1, 1, 76), (2, 1, 72), (3, 1, 69)],
        [(0, 1, 69), (1, 1, 65), (2, 1, 67), (3, 1, 64)],
    ]
    for bar, (bass, chord) in enumerate(prog):
        t0 = bar * 4 * beat
        # melancholic pad
        for n in chord:
            add_tone(buf, t0, 4.4 * beat, hz(n), 0.048, TABLES["warm"],
                     attack=0.45, release=0.9, decay=1.4, sustain=0.8)
            add_tone(buf, t0, 4.4 * beat, hz(n) * 0.997, 0.02, TABLES["soft"],
                     attack=0.5, release=0.9, decay=1.5, sustain=0.8)
        # slow descending bass
        add_tone(buf, t0, 1.85 * beat, hz(bass), 0.18, TABLES["sine"],
                 attack=0.02, release=0.15, decay=0.8, sustain=0.55)
        add_tone(buf, t0, 1.85 * beat, hz(bass), 0.07, TABLES["warm"],
                 attack=0.02, release=0.15, decay=0.8, sustain=0.55)
        add_tone(buf, t0 + 2 * beat, 1.7 * beat, hz(bass + 7), 0.13, TABLES["sine"],
                 attack=0.02, release=0.15, decay=0.7, sustain=0.5)
        # sad descending melody
        for off, dur_b, note in melodies[bar]:
            d = dur_b * beat * 0.95
            add_tone(buf, t0 + off * beat, d, hz(note), 0.095, TABLES["tri"],
                     attack=0.03, release=0.12, decay=0.5, sustain=0.55, vibrato=0.006)
            add_tone(buf, t0 + off * beat, d, hz(note), 0.075, TABLES["sine"],
                     attack=0.035, release=0.12, decay=0.5, sustain=0.6, vibrato=0.006)
            add_tone(buf, t0 + off * beat, d * 1.35, hz(note + 12), 0.028, TABLES["bell"],
                     attack=0.005, release=0.3, decay=0.4, sustain=0.0)
        # sparse soft chime on beat 2
        add_tone(buf, t0 + 2 * beat, 1.2 * beat, hz(chord[-1] + 12), 0.03, TABLES["bell"],
                 attack=0.005, release=0.4, decay=0.5, sustain=0.0)
    return finalize(fold_loop(buf, loop_len, 0.01, 0.02), 0.82)


# ---------------------------------------------------------------------------
# Sound effects (original short cues)
# ---------------------------------------------------------------------------


def sfx_buf(seconds: float) -> list[float]:
    return [0.0] * int(round(seconds * SR))


def add_chime(buf, t, note, amp, dur=0.28, decay=0.09, table="bell"):
    f = hz(note)
    add_tone(buf, t, dur, f, amp, TABLES[table], attack=0.002, release=dur * 0.4,
             decay=decay, sustain=0.0)
    add_tone(buf, t, dur * 0.7, f * 2.0, amp * 0.18, TABLES["sine"], attack=0.002,
             release=dur * 0.25, decay=decay * 0.5, sustain=0.0)


def sfx_type():
    rng = random.Random(301)
    buf = sfx_buf(0.065)
    add_noise(buf, 0.0, 0.035, 0.9, rng, color="bright", attack=0.0008, release=0.008,
              decay=0.012, sustain=0.0)
    add_tone(buf, 0.0, 0.045, 1500.0, 0.55, TABLES["sine"], attack=0.001, release=0.01,
             decay=0.014, sustain=0.0, slide=0.55)
    add_tone(buf, 0.0, 0.05, 320.0, 0.4, TABLES["sine"], attack=0.001, release=0.012,
             decay=0.02, sustain=0.0)
    fade_edges(buf, 0.0008, 0.006)
    return finalize(buf, 0.72)


def sfx_delete():
    rng = random.Random(302)
    buf = sfx_buf(0.1)
    add_tone(buf, 0.0, 0.088, 980.0, 0.75, TABLES["soft"], attack=0.002, release=0.02,
             decay=0.05, sustain=0.15, slide=0.42)
    add_noise(buf, 0.0, 0.02, 0.35, rng, color="bright", attack=0.0005, release=0.005,
              decay=0.006, sustain=0.0)
    fade_edges(buf, 0.001, 0.008)
    return finalize(buf, 0.72, soft=True, drive=1.3)


def sfx_enter():
    buf = sfx_buf(0.17)
    add_tone(buf, 0.0, 0.055, 660.0, 0.7, TABLES["organ"], attack=0.003, release=0.02,
             decay=0.05, sustain=0.3)
    add_tone(buf, 0.0, 0.055, 1320.0, 0.2, TABLES["sine"], attack=0.003, release=0.02,
             decay=0.04, sustain=0.2)
    add_tone(buf, 0.055, 0.11, 990.0, 0.75, TABLES["organ"], attack=0.003, release=0.03,
             decay=0.07, sustain=0.35)
    add_tone(buf, 0.055, 0.11, 1980.0, 0.22, TABLES["sine"], attack=0.003, release=0.03,
             decay=0.05, sustain=0.2)
    fade_edges(buf, 0.001, 0.012)
    return finalize(buf, 0.8, soft=True, drive=1.3)


def sfx_countdown():
    buf = sfx_buf(0.94)
    for i, t in enumerate((0.0, 0.2, 0.4)):
        f = 523.25
        add_tone(buf, t, 0.14, f, 0.6, TABLES["soft"], attack=0.004, release=0.04,
                 decay=0.09, sustain=0.4)
        add_tone(buf, t, 0.14, f, 0.25, TABLES["square"], attack=0.004, release=0.04,
                 decay=0.08, sustain=0.3)
    # "go!" chord
    for note, amp in ((78, 0.45), (84, 0.4), (90, 0.35)):
        add_chime(buf, 0.6, note, amp, dur=0.3, decay=0.14)
        add_tone(buf, 0.6, 0.3, hz(note), amp * 0.7, TABLES["soft"], attack=0.004,
                 release=0.06, decay=0.2, sustain=0.4)
    fade_edges(buf, 0.002, 0.03)
    return finalize(buf, 0.83, soft=True, drive=1.3)


def sfx_word_ok():
    buf = sfx_buf(0.3)
    add_chime(buf, 0.0, 76, 0.5, dur=0.2, decay=0.08)
    add_chime(buf, 0.07, 81, 0.58, dur=0.22, decay=0.09)
    add_chime(buf, 0.12, 88, 0.14, dur=0.16, decay=0.07)
    fade_edges(buf, 0.001, 0.02)
    return finalize(buf, 0.81, soft=True, drive=1.3)


def sfx_word_great():
    buf = sfx_buf(0.46)
    for t, note, amp in ((0.0, 72, 0.42), (0.055, 76, 0.44), (0.11, 79, 0.46), (0.165, 84, 0.52)):
        add_chime(buf, t, note, amp, dur=0.26, decay=0.1)
        add_tone(buf, t, 0.16, hz(note), amp * 0.4, TABLES["soft"], attack=0.003,
                 release=0.04, decay=0.1, sustain=0.25)
    add_chime(buf, 0.24, 91, 0.16, dur=0.18, decay=0.07)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.83, soft=True, drive=1.3)


def sfx_word_perfect():
    rng = random.Random(307)
    buf = sfx_buf(0.58)
    for t, note, amp in ((0.0, 77, 0.4), (0.05, 81, 0.42), (0.1, 84, 0.44), (0.15, 89, 0.48)):
        add_chime(buf, t, note, amp, dur=0.26, decay=0.09)
    for note, amp in ((77, 0.3), (81, 0.3), (84, 0.3), (89, 0.28)):
        add_chime(buf, 0.22, note, amp, dur=0.34, decay=0.13)
    add_swell_noise(buf, 0.14, 0.4, 0.1, rng, color="bright", peak_at=0.3)
    fade_edges(buf, 0.001, 0.035)
    return finalize(buf, 0.84, soft=True, drive=1.3)


def sfx_word_fantastic():
    rng = random.Random(308)
    buf = sfx_buf(0.76)
    run = ((0.0, 72), (0.045, 74), (0.09, 76), (0.135, 79), (0.18, 81), (0.225, 84), (0.27, 88))
    for i, (t, note) in enumerate(run):
        add_chime(buf, t, note, 0.36 + 0.02 * i, dur=0.22, decay=0.08)
        add_tone(buf, t, 0.14, hz(note), 0.2, TABLES["soft"], attack=0.003, release=0.03,
                 decay=0.09, sustain=0.25)
    for t, note, amp in ((0.34, 84, 0.32), (0.34, 88, 0.3), (0.34, 91, 0.28), (0.34, 96, 0.24)):
        add_chime(buf, t, note, amp, dur=0.38, decay=0.15)
    add_swell_noise(buf, 0.2, 0.52, 0.12, rng, color="bright", peak_at=0.35)
    add_kick(buf, 0.34, 0.35, dur=0.2, f0=120.0, f1=48.0)
    fade_edges(buf, 0.001, 0.04)
    return finalize(buf, 0.85, soft=True, drive=1.35)


def sfx_combo():
    buf = sfx_buf(0.44)
    for t, note, amp in ((0.0, 79, 0.5), (0.075, 83, 0.52), (0.15, 86, 0.58)):
        add_chime(buf, t, note, amp, dur=0.24, decay=0.09)
        add_tone(buf, t, 0.18, hz(note), amp * 0.5, TABLES["soft"], attack=0.003,
                 release=0.04, decay=0.1, sustain=0.2)
    add_chime(buf, 0.24, 86, 0.22, dur=0.18, decay=0.07)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.83, soft=True, drive=1.3)


def sfx_word_wrong():
    rng = random.Random(310)
    buf = sfx_buf(0.36)
    for t, d, f, amp in ((0.0, 0.12, 155.6, 0.5), (0.13, 0.19, 138.6, 0.55)):
        add_tone(buf, t, d, f, amp, TABLES["saw"], attack=0.004, release=0.025,
                 decay=d * 0.8, sustain=0.45, slide=0.97)
        add_tone(buf, t, d, f * 0.5, amp * 0.5, TABLES["square"], attack=0.004,
                 release=0.025, decay=d * 0.8, sustain=0.4)
    add_noise(buf, 0.0, 0.3, 0.06, rng, color="dark", attack=0.01, release=0.05,
              decay=0.25, sustain=0.2)
    fade_edges(buf, 0.002, 0.02)
    return finalize(buf, 0.8, soft=True, drive=1.4)


def sfx_miss():
    buf = sfx_buf(0.4)
    add_tone(buf, 0.0, 0.34, 420.0, 0.75, TABLES["tri"], attack=0.01, release=0.06,
             decay=0.26, sustain=0.25, vibrato=0.025, vib_rate=11.0, slide=0.36)
    add_tone(buf, 0.0, 0.3, 210.0, 0.32, TABLES["sine"], attack=0.01, release=0.06,
             decay=0.24, sustain=0.2, vibrato=0.02, vib_rate=11.0, slide=0.4)
    add_tone(buf, 0.26, 0.12, 110.0, 0.3, TABLES["sine"], attack=0.005, release=0.04,
             decay=0.06, sustain=0.0, slide=0.7)
    fade_edges(buf, 0.003, 0.03)
    return finalize(buf, 0.79, soft=True, drive=1.3)


def sfx_points():
    buf = sfx_buf(0.27)
    add_chime(buf, 0.0, 83, 0.5, dur=0.1, decay=0.05)
    add_chime(buf, 0.06, 88, 0.6, dur=0.2, decay=0.08)
    add_tone(buf, 0.06, 0.18, hz(88), 0.25, TABLES["soft"], attack=0.002, release=0.04,
             decay=0.1, sustain=0.2)
    fade_edges(buf, 0.001, 0.02)
    return finalize(buf, 0.79, soft=True, drive=1.3)


def sfx_level_up():
    rng = random.Random(313)
    buf = sfx_buf(0.94)
    for i, note in enumerate((72, 76, 79, 84)):
        t = i * 0.1
        add_chime(buf, t, note, 0.48, dur=0.26, decay=0.11)
        add_tone(buf, t, 0.18, hz(note), 0.26, TABLES["organ"], attack=0.004,
                 release=0.04, decay=0.12, sustain=0.3)
    for note, amp in ((84, 0.32), (88, 0.3), (91, 0.28), (96, 0.24)):
        add_chime(buf, 0.4, note, amp, dur=0.5, decay=0.2)
        add_tone(buf, 0.4, 0.48, hz(note), amp * 0.6, TABLES["soft"], attack=0.006,
                 release=0.1, decay=0.35, sustain=0.35)
    add_swell_noise(buf, 0.3, 0.58, 0.14, rng, color="bright", peak_at=0.25)
    add_kick(buf, 0.4, 0.4, dur=0.22, f0=125.0, f1=45.0)
    add_snare(buf, 0.4, 0.12, rng)
    fade_edges(buf, 0.001, 0.05)
    return finalize(buf, 0.86, soft=True, drive=1.35)


def sfx_shelf_row():
    rng = random.Random(314)
    buf = sfx_buf(0.44)
    add_tone(buf, 0.0, 0.24, 185.0, 0.5, TABLES["warm"], attack=0.004, release=0.05,
             decay=0.16, sustain=0.25, slide=0.55)
    add_noise(buf, 0.0, 0.26, 0.35, rng, color="dark", attack=0.01, release=0.06,
              decay=0.18, sustain=0.25)
    for t, f, amp in ((0.17, 175.0, 0.45), (0.24, 155.0, 0.42), (0.31, 135.0, 0.4)):
        add_tone(buf, t, 0.07, f, amp, TABLES["sine"], attack=0.001, release=0.015,
                 decay=0.028, sustain=0.0, slide=0.8)
        add_noise(buf, t, 0.035, amp * 0.4, rng, color="band", attack=0.001,
                  release=0.01, decay=0.015, sustain=0.0)
    fade_edges(buf, 0.002, 0.03)
    return finalize(buf, 0.79, soft=True, drive=1.35)


def sfx_book_drop():
    rng = random.Random(315)
    buf = sfx_buf(0.36)
    add_tone(buf, 0.0, 0.17, 140.0, 0.9, TABLES["sine"], attack=0.001, release=0.04,
             decay=0.06, sustain=0.0, slide=0.37)
    add_noise(buf, 0.0, 0.1, 0.5, rng, color="dark", attack=0.001, release=0.03,
              decay=0.04, sustain=0.0)
    add_noise(buf, 0.11, 0.17, 0.45, rng, color="bright", attack=0.003, release=0.04,
              decay=0.055, sustain=0.1)
    add_noise(buf, 0.17, 0.1, 0.22, rng, color="band", attack=0.002, release=0.03,
              decay=0.035, sustain=0.0)
    add_tone(buf, 0.11, 0.05, 260.0, 0.2, TABLES["sine"], attack=0.001, release=0.015,
             decay=0.02, sustain=0.0)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.81, soft=True, drive=1.35)


def sfx_book_sparkle():
    rng = random.Random(316)
    buf = sfx_buf(0.52)
    for t, note, amp in ((0.0, 84, 0.34), (0.05, 88, 0.36), (0.1, 91, 0.36), (0.15, 96, 0.4)):
        add_chime(buf, t, note, amp, dur=0.26, decay=0.1)
    add_tone(buf, 0.02, 0.36, 800.0, 0.2, TABLES["sine"], attack=0.03, release=0.1,
             decay=0.25, sustain=0.3, slide=3.2, vibrato=0.01, vib_rate=9.0)
    add_swell_noise(buf, 0.0, 0.48, 0.13, rng, color="bright", peak_at=0.45)
    fade_edges(buf, 0.001, 0.035)
    return finalize(buf, 0.79, soft=True, drive=1.3)


def sfx_ice_shatter():
    rng = random.Random(317)
    buf = sfx_buf(0.58)
    add_noise(buf, 0.0, 0.26, 0.8, rng, color="bright", attack=0.001, release=0.05,
              decay=0.055, sustain=0.0)
    add_tone(buf, 0.0, 0.14, 170.0, 0.55, TABLES["sine"], attack=0.001, release=0.03,
             decay=0.05, sustain=0.0, slide=0.35)
    shards = ((0.02, 100, 0.45), (0.07, 104, 0.38), (0.13, 98, 0.32), (0.2, 106, 0.26), (0.27, 102, 0.2))
    for t, note, amp in shards:
        add_chime(buf, t, note, amp, dur=0.22, decay=0.05, table="glass")
    add_noise(buf, 0.1, 0.25, 0.35, rng, color="bright", attack=0.002, release=0.05,
              decay=0.07, sustain=0.0)
    fade_edges(buf, 0.0008, 0.03)
    return finalize(buf, 0.84, soft=True, drive=1.35)


def sfx_burn():
    rng = random.Random(318)
    buf = sfx_buf(0.6)
    add_swell_noise(buf, 0.0, 0.56, 0.5, rng, color="dark", peak_at=0.15)
    add_noise(buf, 0.0, 0.56, 0.35, rng, color="bright", attack=0.02, release=0.1,
              decay=0.32, sustain=0.15)
    add_tone(buf, 0.0, 0.5, 480.0, 0.35, TABLES["tri"], attack=0.01, release=0.1,
             decay=0.3, sustain=0.2, slide=0.23, vibrato=0.02, vib_rate=9.0)
    for _ in range(14):
        t = rng.uniform(0.02, 0.5)
        amp = rng.uniform(0.3, 0.7)
        add_noise(buf, t, 0.025, amp, rng, color=rng.choice(("bright", "band")),
                  attack=0.0005, release=0.006, decay=0.01, sustain=0.0)
    fade_edges(buf, 0.002, 0.05)
    return finalize(buf, 0.79, soft=True, drive=1.4)


def sfx_power_fire():
    rng = random.Random(319)
    buf = sfx_buf(0.64)
    add_swell_noise(buf, 0.0, 0.5, 0.5, rng, color="band", peak_at=0.55)
    add_swell_noise(buf, 0.05, 0.45, 0.3, rng, color="bright", peak_at=0.6)
    add_tone(buf, 0.0, 0.46, 150.0, 0.32, TABLES["saw"], attack=0.03, release=0.1,
             decay=0.3, sustain=0.5, slide=4.2)
    add_tone(buf, 0.0, 0.46, 300.0, 0.14, TABLES["sine"], attack=0.03, release=0.1,
             decay=0.3, sustain=0.5, slide=4.2)
    for _ in range(10):
        t = rng.uniform(0.24, 0.56)
        add_noise(buf, t, 0.022, rng.uniform(0.25, 0.6), rng,
                  color=rng.choice(("bright", "band")), attack=0.0005, release=0.006,
                  decay=0.009, sustain=0.0)
    add_kick(buf, 0.32, 0.4, dur=0.2, f0=125.0, f1=50.0)
    fade_edges(buf, 0.002, 0.04)
    return finalize(buf, 0.84, soft=True, drive=1.35)


def sfx_power_ice():
    rng = random.Random(320)
    buf = sfx_buf(0.64)
    for t, note, amp in ((0.0, 84, 0.34), (0.05, 88, 0.36), (0.1, 91, 0.36),
                         (0.15, 96, 0.38), (0.2, 100, 0.4)):
        add_chime(buf, t, note, amp, dur=0.26, decay=0.09)
    for t, note, amp in ((0.22, 84, 0.24), (0.22, 88, 0.24), (0.22, 91, 0.22), (0.22, 96, 0.22)):
        add_chime(buf, t, note, amp, dur=0.36, decay=0.14)
    add_swell_noise(buf, 0.02, 0.54, 0.13, rng, color="bright", peak_at=0.4)
    fade_edges(buf, 0.001, 0.04)
    return finalize(buf, 0.83, soft=True, drive=1.3)


def sfx_power_slow():
    rng = random.Random(321)
    buf = sfx_buf(0.7)
    add_tone(buf, 0.0, 0.6, 880.0, 0.65, TABLES["soft"], attack=0.01, release=0.14,
             decay=0.5, sustain=0.35, slide=0.15, vibrato=0.012, vib_rate=6.0)
    add_tone(buf, 0.0, 0.6, 440.0, 0.25, TABLES["tri"], attack=0.01, release=0.14,
             decay=0.5, sustain=0.35, slide=0.15)
    add_swell_noise(buf, 0.0, 0.58, 0.25, rng, color="dark", peak_at=0.3)
    fade_edges(buf, 0.002, 0.05)
    return finalize(buf, 0.81, soft=True, drive=1.35)


def sfx_power_wind():
    rng = random.Random(322)
    buf = sfx_buf(0.64)
    add_swell_noise(buf, 0.0, 0.6, 0.55, rng, color="band", peak_at=0.45)
    add_swell_noise(buf, 0.03, 0.56, 0.3, rng, color="bright", peak_at=0.35)
    add_tone(buf, 0.0, 0.3, 480.0, 0.22, TABLES["sine"], attack=0.05, release=0.08,
             decay=0.25, sustain=0.5, slide=1.85, vibrato=0.02, vib_rate=8.0)
    add_tone(buf, 0.3, 0.28, 880.0, 0.18, TABLES["sine"], attack=0.04, release=0.1,
             decay=0.2, sustain=0.4, slide=0.62, vibrato=0.02, vib_rate=8.0)
    fade_edges(buf, 0.003, 0.04)
    return finalize(buf, 0.8, soft=True, drive=1.3)


def sfx_ice_end():
    rng = random.Random(323)
    buf = sfx_buf(0.48)
    for t, note, amp in ((0.0, 91, 0.42), (0.07, 88, 0.36), (0.14, 84, 0.31),
                         (0.21, 81, 0.26), (0.28, 77, 0.22)):
        add_chime(buf, t, note, amp, dur=0.17, decay=0.07)
    add_noise(buf, 0.0, 0.34, 0.16, rng, color="bright", attack=0.01, release=0.1,
              decay=0.16, sustain=0.1)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.79, soft=True, drive=1.3)


def sfx_slow_end():
    buf = sfx_buf(0.48)
    add_tone(buf, 0.0, 0.38, 240.0, 0.55, TABLES["sine"], attack=0.01, release=0.07,
             decay=0.3, sustain=0.4, slide=4.1)
    add_tone(buf, 0.0, 0.38, 480.0, 0.2, TABLES["soft"], attack=0.01, release=0.07,
             decay=0.3, sustain=0.4, slide=3.25)
    for t, note, amp in ((0.0, 72, 0.35), (0.05, 76, 0.35), (0.1, 79, 0.38)):
        add_chime(buf, t, note, amp, dur=0.16, decay=0.07)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.79, soft=True, drive=1.3)


def sfx_power_ok():
    buf = sfx_buf(0.4)
    add_tone(buf, 0.0, 0.13, hz(76), 0.55, TABLES["soft"], attack=0.004, release=0.04,
             decay=0.1, sustain=0.35)
    add_tone(buf, 0.09, 0.26, hz(83), 0.55, TABLES["soft"], attack=0.004, release=0.06,
             decay=0.16, sustain=0.4)
    for note, amp in ((81, 0.34), (85, 0.32), (88, 0.32)):
        add_chime(buf, 0.12, note, amp, dur=0.26, decay=0.12)
    add_chime(buf, 0.09, 83, 0.35, dur=0.24, decay=0.1)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.83, soft=True, drive=1.3)


def sfx_sign_drop():
    rng = random.Random(326)
    buf = sfx_buf(0.7)
    # wobbling descent while the sign falls
    add_tone(buf, 0.0, 0.32, 240.0, 0.35, TABLES["saw"], attack=0.005, release=0.04,
             decay=0.26, sustain=0.3, slide=0.42, vibrato=0.03, vib_rate=14.0)
    # crash landing
    add_kick(buf, 0.3, 0.85, dur=0.24, f0=125.0, f1=44.0)
    add_noise(buf, 0.3, 0.3, 0.6, rng, color="bright", attack=0.001, release=0.06,
              decay=0.05, sustain=0.0)
    add_tone(buf, 0.3, 0.36, 196.0, 0.22, TABLES["square"], attack=0.002, release=0.08,
             decay=0.16, sustain=0.12, vibrato=0.02, vib_rate=12.0)
    add_tone(buf, 0.3, 0.32, 392.0, 0.12, TABLES["sine"], attack=0.002, release=0.08,
             decay=0.16, sustain=0.1)
    fade_edges(buf, 0.003, 0.05)
    return finalize(buf, 0.83, soft=True, drive=1.4)


def sfx_face_happy():
    buf = sfx_buf(0.46)
    for t, note, amp in ((0.0, 79, 0.48), (0.09, 84, 0.5), (0.18, 88, 0.55)):
        add_tone(buf, t, 0.14, hz(note), amp, TABLES["soft"], attack=0.004, release=0.05,
                 decay=0.11, sustain=0.35, vibrato=0.012, vib_rate=9.0)
        add_chime(buf, t, note, amp * 0.55, dur=0.2, decay=0.08)
    fade_edges(buf, 0.001, 0.03)
    return finalize(buf, 0.81, soft=True, drive=1.3)


def sfx_face_sad():
    buf = sfx_buf(0.6)
    for t, d, note, slide, amp in ((0.0, 0.24, 74, 0.94, 0.55), (0.25, 0.31, 71, 0.9, 0.5)):
        add_tone(buf, t, d, hz(note), amp, TABLES["tri"], attack=0.015, release=0.07,
                 decay=d * 0.9, sustain=0.5, slide=slide, vibrato=0.015, vib_rate=6.0)
        add_tone(buf, t, d, hz(note - 12), amp * 0.4, TABLES["sine"], attack=0.015,
                 release=0.07, decay=d * 0.9, sustain=0.45, slide=slide)
    fade_edges(buf, 0.002, 0.04)
    return finalize(buf, 0.79, soft=True, drive=1.3)


def sfx_lose_crouch():
    rng = random.Random(329)
    buf = sfx_buf(0.88)
    add_tone(buf, 0.0, 0.74, 420.0, 0.65, TABLES["soft"], attack=0.03, release=0.16,
             decay=0.6, sustain=0.4, slide=0.22, vibrato=0.03, vib_rate=9.0)
    add_tone(buf, 0.0, 0.74, 210.0, 0.3, TABLES["tri"], attack=0.03, release=0.16,
             decay=0.6, sustain=0.4, slide=0.22)
    add_swell_noise(buf, 0.0, 0.72, 0.25, rng, color="dark", peak_at=0.25)
    add_kick(buf, 0.72, 0.3, dur=0.2, f0=95.0, f1=45.0)
    fade_edges(buf, 0.003, 0.05)
    return finalize(buf, 0.81, soft=True, drive=1.35)


def sfx_lose_papers():
    rng = random.Random(330)
    buf = sfx_buf(1.15)
    add_swell_noise(buf, 0.0, 0.26, 0.4, rng, color="bright", peak_at=0.2)
    add_tone(buf, 0.05, 0.9, 700.0, 0.15, TABLES["sine"], attack=0.05, release=0.2,
             decay=0.7, sustain=0.2, slide=0.35, vibrato=0.015, vib_rate=8.0)
    for i in range(16):
        t = 0.03 + i * 0.062 + rng.uniform(-0.015, 0.015)
        amp = 0.55 * (1.0 - i / 19.0) * rng.uniform(0.7, 1.0)
        dur = rng.uniform(0.045, 0.09)
        color = "bright" if i % 3 else "band"
        add_noise(buf, max(0.0, t), dur, amp, rng, color=color, attack=0.002,
                  release=0.025, decay=dur * 0.6, sustain=0.15)
    fade_edges(buf, 0.002, 0.06)
    return finalize(buf, 0.81, soft=True, drive=1.4)


# ---------------------------------------------------------------------------
# Cue registry (same keys / kinds as ORIGINAL_SOUNDS, clean semantic filenames)
# ---------------------------------------------------------------------------

MUSIC_CUES = [
    ("music_menu", "music_menu.wav", compose_menu),
    ("music_level1", "music_level1.wav", compose_level1),
    ("music_level2", "music_level2.wav", compose_level2),
    ("music_level3", "music_level3.wav", compose_level3),
    ("music_calm", "music_ice_slow.wav", compose_ice_slow),
    ("music_danger", "music_tense.wav", compose_tense),
    ("music_gameover", "music_game_over.wav", compose_game_over),
]

SFX_CUES = [
    ("type_letter", "sfx_type.wav", sfx_type),
    ("delete_letter", "sfx_delete.wav", sfx_delete),
    ("submit", "sfx_enter.wav", sfx_enter),
    ("countdown", "sfx_countdown.wav", sfx_countdown),
    ("correct", "sfx_word_ok.wav", sfx_word_ok),
    ("correct_great", "sfx_word_great.wav", sfx_word_great),
    ("correct_perfect", "sfx_word_perfect.wav", sfx_word_perfect),
    ("correct_fantastic", "sfx_word_fantastic.wav", sfx_word_fantastic),
    ("streak", "sfx_combo.wav", sfx_combo),
    ("wrong_submit", "sfx_word_wrong.wav", sfx_word_wrong),
    ("miss", "sfx_miss.wav", sfx_miss),
    ("score_tick", "sfx_points.wav", sfx_points),
    ("level_up", "sfx_level_up.wav", sfx_level_up),
    ("books_down", "sfx_shelf_row.wav", sfx_shelf_row),
    ("book_drop", "sfx_book_drop.wav", sfx_book_drop),
    ("book_flash", "sfx_book_sparkle.wav", sfx_book_sparkle),
    ("ice_shatter", "sfx_ice_shatter.wav", sfx_ice_shatter),
    ("burn_word", "sfx_burn.wav", sfx_burn),
    ("power_fire", "sfx_power_fire.wav", sfx_power_fire),
    ("power_ice", "sfx_power_ice.wav", sfx_power_ice),
    ("power_slow", "sfx_power_slow.wav", sfx_power_slow),
    ("power_wind", "sfx_power_wind.wav", sfx_power_wind),
    ("ice_end", "sfx_ice_end.wav", sfx_ice_end),
    ("slow_end", "sfx_slow_end.wav", sfx_slow_end),
    ("power_hit", "sfx_power_ok.wav", sfx_power_ok),
    ("gameover_sign", "sfx_sign_drop.wav", sfx_sign_drop),
    ("face_happy", "sfx_face_happy.wav", sfx_face_happy),
    ("face_sad", "sfx_face_sad.wav", sfx_face_sad),
    ("loss_bend", "sfx_lose_crouch.wav", sfx_lose_crouch),
    ("loss_throw", "sfx_lose_papers.wav", sfx_lose_papers),
]


def cue_table() -> dict[str, tuple[str, str]]:
    table: dict[str, tuple[str, str]] = {}
    for cue, filename, _ in MUSIC_CUES:
        table[cue] = (filename, "music")
    for cue, filename, _ in SFX_CUES:
        table[cue] = (filename, "sfx")
    return table


# ---------------------------------------------------------------------------
# WAV I/O + TS manifest emission
# ---------------------------------------------------------------------------


def write_wav(path: Path, buf: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    samples = array("h", (max(-32768, min(32767, int(round(v * 32767.0)))) for v in buf))
    if sys.byteorder != "little":
        samples.byteswap()
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(samples.tobytes())


def write_ts(table: dict[str, tuple[str, str]]) -> None:
    lines = [
        "// Auto-generated by scripts/generate-clean-audio.py. Do not edit manually.",
        "",
        "export type OriginalSoundKind = 'music' | 'sfx';",
        "",
        "export interface OriginalSoundAsset {",
        "  readonly file: string;",
        "  readonly kind: OriginalSoundKind;",
        "}",
        "",
        "export const ORIGINAL_SOUNDS = {",
    ]
    for cue in sorted(table):
        filename, kind = table[cue]
        lines.append(f'  "{cue}": {{ file: "sounds/{filename}", kind: "{kind}" }},')
    lines.append("} as const satisfies Record<string, OriginalSoundAsset>;")
    TS_OUT.parent.mkdir(parents=True, exist_ok=True)
    TS_OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")


def generate() -> None:
    SOUNDS_DIR.mkdir(parents=True, exist_ok=True)
    table = cue_table()
    planned = {name for name, _ in table.values()}

    # Remove stale audio: all original mp3s and any outdated generated wavs.
    removed = 0
    for p in sorted(SOUNDS_DIR.iterdir()):
        if not p.is_file():
            continue
        if p.suffix.lower() == ".mp3" or (p.suffix.lower() == ".wav" and p.name not in planned):
            p.unlink()
            removed += 1

    total_bytes = 0
    for cue, filename, fn in MUSIC_CUES + SFX_CUES:
        buf = fn()
        path = SOUNDS_DIR / filename
        write_wav(path, buf)
        total_bytes += path.stat().st_size
        print(f"  wrote {filename:24s} {len(buf) / SR:6.2f}s  {path.stat().st_size / 1024:7.1f} KiB  <- {cue}")

    write_ts(table)
    print(f"\nRemoved {removed} stale/original audio file(s).")
    print(f"Generated {len(table)} WAV files, {total_bytes / 1024:.1f} KiB ({total_bytes / (1024 * 1024):.2f} MiB) total.")
    print(f"Wrote {TS_OUT.relative_to(ROOT)}")


# ---------------------------------------------------------------------------
# Validation (--check)
# ---------------------------------------------------------------------------


def validate() -> int:
    errors: list[str] = []
    text = TS_OUT.read_text(encoding="utf-8")
    entries = re.findall(r'^\s*"([^"]+)":\s*\{\s*file:\s*"([^"]+)",\s*kind:\s*"(music|sfx)"\s*\},?\s*$', text, re.M)
    cues = {cue: (file, kind) for cue, file, kind in entries}
    if len(cues) != 37:
        errors.append(f"expected 37 cues in TS manifest, found {len(cues)}")
    if len(entries) != len(cues):
        errors.append("duplicate cue keys in TS manifest")
    kind_counts = {k: sum(1 for _, kind in cues.values() if kind == k) for k in ("music", "sfx")}
    if kind_counts != {"music": 7, "sfx": 30}:
        errors.append(f"unexpected kind counts: {kind_counts}")

    expected_keys = {cue for cue, _, _ in MUSIC_CUES + SFX_CUES}
    if set(cues) != expected_keys:
        errors.append(f"cue key mismatch: missing={sorted(expected_keys - set(cues))} extra={sorted(set(cues) - expected_keys)}")

    audio_files = [p for p in sorted(SOUNDS_DIR.iterdir()) if p.is_file()]
    mp3s = [p.name for p in audio_files if p.suffix.lower() == ".mp3"]
    if mp3s:
        errors.append(f"original .mp3 files still present: {mp3s}")

    referenced: set[str] = set()
    total_bytes = 0
    print(f"{'file':24s} {'kind':5s} {'dur(s)':>7s} {'peak':>5s} {'rms':>5s}  cue")
    for cue in sorted(cues):
        rel, kind = cues[cue]
        if not rel.startswith("sounds/") or not rel.endswith(".wav"):
            errors.append(f"{cue}: bad path {rel}")
            continue
        name = rel[len("sounds/"):]
        referenced.add(name)
        path = SOUNDS_DIR / name
        if not path.is_file():
            errors.append(f"{cue}: missing file {rel}")
            continue
        total_bytes += path.stat().st_size
        try:
            with wave.open(str(path), "rb") as w:
                ch, sw, fr, nframes = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
                raw = w.readframes(nframes)
        except wave.Error as exc:
            errors.append(f"{name}: invalid WAV ({exc})")
            continue
        if (ch, sw, fr) != (1, 2, SR):
            errors.append(f"{name}: expected mono/16-bit/{SR}Hz, got ch={ch} sw={sw} fr={fr}")
        dur = nframes / fr if fr else 0.0
        samples = array("h")
        samples.frombytes(raw)
        if sys.byteorder != "little":
            samples.byteswap()
        peak = max((abs(s) for s in samples), default=0) / 32768.0
        rms = math.sqrt(sum(s * s for s in samples) / max(1, len(samples))) / 32768.0
        if kind == "music":
            if not (7.5 <= dur <= 12.5):
                errors.append(f"{name}: music duration {dur:.2f}s out of range")
            if not (0.7 <= peak <= 0.92):
                errors.append(f"{name}: music peak {peak:.3f} out of range")
        else:
            if not (0.05 <= dur <= 1.25):
                errors.append(f"{name}: sfx duration {dur:.2f}s out of range")
            if not (0.65 <= peak <= 0.9):
                errors.append(f"{name}: sfx peak {peak:.3f} out of range")
        if rms < 0.03:
            errors.append(f"{name}: rms {rms:.3f} too quiet (possible silence)")
        if abs(samples[0]) > 400 or abs(samples[-1]) > 400:
            errors.append(f"{name}: edge samples not faded (first={samples[0]}, last={samples[-1]})")
        print(f"{name:24s} {kind:5s} {dur:7.3f} {peak:5.2f} {rms:5.2f}  {cue}")

    extra = sorted(p.name for p in audio_files if p.suffix.lower() == ".wav" and p.name not in referenced)
    if extra:
        errors.append(f"unreferenced WAV files present: {extra}")

    print(f"\nWAV files: {len(referenced)} referenced, total {total_bytes / 1024:.1f} KiB ({total_bytes / (1024 * 1024):.2f} MiB), mp3 remaining: {len(mp3s)}")
    if total_bytes > 5 * 1024 * 1024:
        errors.append(f"total audio size {total_bytes / (1024 * 1024):.2f} MiB exceeds 5 MiB target")
    if errors:
        print("\nVALIDATION FAILED:")
        for e in errors:
            print(f"  - {e}")
        return 1
    print("VALIDATION PASSED: all 37 cues have valid WAV files, no mp3 remains.")
    return 0


def main(argv: list[str]) -> int:
    if "--check" in argv:
        return validate()
    generate()
    print()
    return validate()


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
