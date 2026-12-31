#!/usr/bin/env python3
"""Generates clean-room text data and an open-licensed word dictionary.

Texts are original English strings authored for this remake (same JSON schema
the UI expects). The dictionary is filtered from `dwyl/english-words`
(`words_alpha.txt`, released into the public domain under the Unlicense) to
lowercase A-Z words of 4-10 letters. No data from the original game is used.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "classic" / "data"
WORDLIST_URL = "https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt"

TEXTS_GAME = {
    "bonus": {"fire": "FIRE", "ice": "ICE", "slow": "SLOW", "wind": "WIND"},
    "indicators": {
        "miss": "MISS",
        "bad": "BAD!",
        "good": "GOOD",
        "great": "GREAT",
        "perfect": "PERFECT",
        "fantastic": "FANTASTIC",
        "inARow": "IN A ROW",
    },
    "countdown": {"line1": "START", "line2": "TYPING!"},
    "loading": "LOADING",
    "level": "LEVEL",
    "points": "SCORE",
    "special": "SPECIAL",
    "lost": "YOU LOST!",
}

TEXTS_MODE = {
    "tooltips": {"abort": "Quit to menu"},
    "mainMenu": {"buttons": {"play": "PLAY"}},
    "requests": {
        "failure": "FAILED",
        "retryWithCancel": "RETRY?",
        "retryWithoutCancel": "PRESS RETRY TO PLAY AGAIN",
    },
    "game": {"quit": {"title": "QUIT", "yes": "YES", "no": "NO"}},
    "controlBar": {"music": "Music", "effects": "Sound effects"},
    "errors": {"fatal": "Something went wrong.\nPlease reload the page and try again."},
}


def load_word_source(wordlist: str | None) -> str:
    if wordlist:
        return Path(wordlist).read_text(encoding="utf-8")
    request = urllib.request.Request(WORDLIST_URL, headers={"User-Agent": "typewright-clean-assets"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read().decode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--wordlist", help="Optional local words_alpha.txt path (offline generation)")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "texts-game.json").write_text(
        json.dumps(TEXTS_GAME, indent=2) + "\n", encoding="utf-8"
    )
    (OUT_DIR / "texts-mode.json").write_text(
        json.dumps(TEXTS_MODE, indent=2) + "\n", encoding="utf-8"
    )

    source = load_word_source(args.wordlist)
    pattern = re.compile(r"^[a-z]{4,10}$")
    words = []
    seen = set()
    for raw in source.splitlines():
        word = raw.strip().lower()
        if word and pattern.match(word) and word not in seen:
            seen.add(word)
            words.append(word)
    if not words:
        raise SystemExit("Word list produced no words; check the source file")
    (OUT_DIR / "dictionary.txt").write_text("\n".join(words) + "\n", encoding="utf-8")

    counts: dict[int, int] = {}
    for word in words:
        counts[len(word)] = counts.get(len(word), 0) + 1
    print(f"Wrote texts and dictionary ({len(words)} words: {dict(sorted(counts.items()))})")


if __name__ == "__main__":
    main()
