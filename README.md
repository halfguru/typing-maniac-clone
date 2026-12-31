# Typewright

**A modern HD typing game with classic arcade mechanics**

_Type fast. Score high._

[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Phaser](https://img.shields.io/badge/Phaser-4.3-3178C6?style=flat)](https://phaser.io/)
[![License](https://img.shields.io/badge/License-CC%20BY--NC%204.0-green.svg)](LICENSE)

[![Lint](https://github.com/halfguru/typing-maniac-clone/actions/workflows/lint.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/lint.yml)
[![Test](https://github.com/halfguru/typing-maniac-clone/actions/workflows/test.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/test.yml)
[![Build](https://github.com/halfguru/typing-maniac-clone/actions/workflows/build.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/build.yml)
[![Deploy](https://github.com/halfguru/typing-maniac-clone/actions/workflows/deploy.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/deploy.yml)

<img src="docs/screenshot.png" alt="Typewright modern HD gameplay screenshot" width="800">

---

## How to Play

Words fall from the top of the library. Type them before they hit the floor!

- **Type:** `A-Z`
- **Submit:** `Enter` or `Space`
- **Delete:** `Backspace`
- **Pause:** `Esc` or the pause button opens Resume / Restart / Settings / How to Play / Quit; `Enter`/`Space`/`Esc` resumes
- **Retry:** press `R` on the Game Over screen to retry instantly
- **Help:** menu button, `?`/`F1`, or the pause menu
- **Controls:** top-right buttons open Settings (menu) or Pause (gameplay), toggle fullscreen and music/effects; the `X` button quits to the menu
- **Auto-pause:** switching tabs or losing window focus also pauses

### Modern HD Presentation & QoL

- Crisp **2x internal rendering** (1250x1020 canvas) with a **625x510 logical layout** scaled with `Phaser.Scale.FIT`
- Original vector library backgrounds for menu and gameplay
- Glass-and-brass HUD cards, frame, controls, `LIMIT` sign, word cards, vector keycaps, power-book shelf, level-complete summary, and game-over panel
- Original Gemini-generated character poses, typing hands, and desk/typewriter props with code-driven motion/taps, procedural effects/tower sprites, and synthesized music/SFX
- Persistent best score/level and lifetime stats (games, words, best streak, accuracy), `NEW BEST!` badge and `+X over previous best`
- Settings panel with music/SFX volume sliders, reduced-motion and high-contrast modes
- How to Play overlay, manual pause menu, `R` retry, auto-pause on focus loss, fullscreen, and remembered audio settings

### Mechanics

- **Prefix highlighting** — matching words highlight and typed letters change color
- **Wrong submission** — matching candidates speed up (2x, or 12x for black words) and the streak resets
- **LIMIT** — missed words fill the danger tower; reach the limit and the game ends
- **PROGRESS** — correct words fill the goal tower; complete the target to advance
- **Streak states** — `GOOD`, `GREAT`, `PERFECT`, `FANTASTIC`, with `IN A ROW` checkpoints from 10 up to 850; higher states add score per letter
- **Level complete** — accuracy and error-free bonuses added to your score

### Word Types

| Type   | Unlock  | Weight | Effect                         |
| ------ | ------- | ------ | ------------------------------ |
| Normal | Level 1 | 80%    | Standard word                  |
| Black  | Level 2 | 10%    | Error speed-up x12; white text |
| Fire   | Level 3 | 2%     | Bonus word → **FIRE** book     |
| Ice    | Level 4 | 3%     | Bonus word → **ICE** book      |
| Slow   | Level 5 | 3%     | Bonus word → **SLOW** book     |
| Wind   | Level 6 | 3%     | Bonus word → **WIND** book     |

At levels 2–6, every 5th generated word is the level's magic word. Completing a bonus word turns it into a library book (up to 6 at once). Type the book's label to activate its power:

| Book     | Power                                                                   |
| -------- | ----------------------------------------------------------------------- |
| **FIRE** | Burns every falling word (no points, no lost-word penalty)              |
| **ICE**  | Freezes all words for 8 seconds, pauses spawning, resumes automatically |
| **SLOW** | Slows words x2 for 12 seconds; new words are slowed too                 |
| **WIND** | Resets the lost-word LIMIT counter and paper stack                      |

See `docs/GAME_SPEC.md` for full formulas, parameter tables, and asset notes.

---

## Quick Start

Requires **Node.js 24+** (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Open http://localhost:3000. No environment variables or backend services are required.

### Scripts

```bash
npm run dev            # Vite dev server
npm run build          # Typecheck + production build
npm run preview        # Preview production build
npm run verify         # format:check + lint + typecheck + unit + build
npm run lint           # ESLint
npm run format         # Prettier
npm run test:unit      # Vitest unit tests
npm run test:coverage  # Unit tests with coverage thresholds
npm run test           # Playwright e2e tests (production preview build)
npm run test:all       # Unit + e2e
npm run assets         # Regenerate clean-room data, sprites, and audio
npm run compare        # Optional: build + local reference SWF vs modern compare server
npm run original       # Serve existing dist/ + local reference SWF compare server
```

### Regenerating Assets

Requires Python 3 with Pillow (`pip install pillow`). No local reference files are needed.

```bash
npm run assets
```

- **Character:** `scripts/process-character-poses.py` chroma-keys the original Gemini-generated pose JPEGs in `scripts/clean-assets/character-poses/` into `public/assets/classic/character/poses.png`.
- **Scene props:** `scripts/process-scene-props.py` chroma-keys the Gemini-generated desk/typewriter art in `scripts/clean-assets/scene-props/` into `public/assets/classic/props/`.
- **Hands:** `scripts/process-hands.py` chroma-keys and splits the Gemini-generated hand pair in `scripts/clean-assets/hands/` into `public/assets/classic/character/hands.png`.
- **Sprites:** `scripts/generate-clean-sprites.py` draws towers, indicators, and effects procedurally from `scripts/clean-assets/sprite-layout.json` into 8 palette-quantized 2x sheets under `public/assets/classic/sprites/sheets/`.
- **Audio:** `scripts/generate-clean-audio.py` synthesizes seven looping music tracks and thirty sound effects into `public/assets/classic/sounds/` (stdlib-only).
- **Data:** `scripts/generate-clean-data.py` writes the English UI strings and filters the public-domain `dwyl/english-words` list (Unlicense) into `public/assets/classic/data/dictionary.txt`. It fetches the source list from GitHub unless `--wordlist` is passed.
- **Modern backgrounds:** `node scripts/generate-modern-assets.mjs` regenerates the SVG backgrounds under `public/assets/modern/`.

### Optional Reference Comparison

If you have a local copy of a reference SWF at `reference/typing-maniac.swf` (git-ignored), `npm run compare` serves it in Ruffle next to the modern build at `http://127.0.0.1:8090/`. Ruffle loads from `unpkg.com` (internet required). Nothing under `reference/` is required for building, running, or testing the game.

---

## Tech Stack

| Component   | Technology                                      |
| ----------- | ----------------------------------------------- |
| Language    | [TypeScript 6](https://www.typescriptlang.org/) |
| Game Engine | [Phaser 4](https://phaser.io/)                  |
| Bundler     | [Vite 8](https://vitejs.dev/)                   |
| Unit Tests  | [Vitest 5](https://vitest.dev/) (V8 coverage)   |
| E2E Tests   | [Playwright](https://playwright.dev/)           |
| Quality     | ESLint + Prettier + strict TypeScript           |

Gameplay is authored in the 625x510 logical stage coordinates while rendered on a 1250x1020 canvas (Phaser 4 has no `resolution` option, so the camera zooms 2x and `Phaser.Scale.FIT` scales the result down).

---

## Project Structure

```text
.
├── src/
│   └── game/
│       ├── bootstrap.ts         # Phaser config (1250x1020 backing, 625x510 logical, FIT)
│       ├── scenes/              # BootScene, MenuScene, GameScene
│       ├── config/              # Constants + level/difficulty rules
│       ├── core/                # Deterministic RNG, signals, state machine, dictionary, records, stats, settings, storage
│       ├── audio/               # GameAudio (music/SFX) + persisted settings
│       ├── words/               # Word types, weights, magic-word rule
│       ├── scoring/             # Streak/combo model, level summary, word score
│       ├── gameplay/            # FallingWord, wordMotion, BookTag, BonusFlight, FrameEffect, bookStack, powerRules, geometry
│       ├── ui/                  # CharacterView, chrome/HUD/theme, overlays, pause, settings, help, book shelf, status mirror
│       └── assets/              # Asset manifest/loader + generated manifests
├── public/assets/classic/       # Clean-room generated sprites, sounds, English data
├── public/assets/modern/        # Generated modern HD vector backgrounds
├── scripts/
│   ├── clean-assets/            # Sprite layout spec + word-list Unlicense text
│   ├── generate-clean-data.py
│   ├── generate-clean-sprites.py
│   ├── generate-clean-audio.py
│   ├── generate-modern-assets.mjs
│   └── serve-original.mjs       # Optional comparison server
├── docs/
│   ├── GAME_SPEC.md             # Mechanics, constants, formulas, asset notes
│   └── screenshot.png
├── tests/
│   ├── unit/                    # Vitest unit tests
│   └── game.spec.ts             # Playwright end-to-end tests
└── reference/                   # Optional local-only reference material (git-ignored)
```

---

## License

Project code, modern vector art, original character art, procedural sprites, synthesized audio, and English UI text are licensed under [CC BY-NC 4.0](LICENSE) — free for personal and educational use; commercial use prohibited.

The English dictionary is derived from the public-domain [dwyl/english-words](https://github.com/dwyl/english-words) list (Unlicense). No original game files, fonts, sprites, sounds, or decompiled text are included. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance and dependency notices.

_Unofficial fan-made project; not affiliated with or endorsed by the rights holders of any classic Flash typing game._
