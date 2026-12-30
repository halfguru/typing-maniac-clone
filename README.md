<div align="center">

# ⌨️ Typing Maniac

**A faithful original-mechanics recreation with a modern HD presentation**

_Type fast. Score high._

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Phaser](https://img.shields.io/badge/Phaser-4.3-3178C6?style=flat)](https://phaser.io/)
[![License](https://img.shields.io/badge/License-CC%20BY--NC%204.0-green.svg)](LICENSE)

[![Lint](https://github.com/halfguru/typing-maniac-clone/actions/workflows/lint.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/lint.yml)
[![Test](https://github.com/halfguru/typing-maniac-clone/actions/workflows/test.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/test.yml)
[![Build](https://github.com/halfguru/typing-maniac-clone/actions/workflows/build.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/build.yml)
[![Deploy](https://github.com/halfguru/typing-maniac-clone/actions/workflows/deploy.yml/badge.svg)](https://github.com/halfguru/typing-maniac-clone/actions/workflows/deploy.yml)

<img src="docs/screenshot.png" alt="Typing Maniac modern HD gameplay screenshot" width="800">

</div>

---

## 🎮 How to Play

Words fall from the top of the library. Type them before they hit the floor!

- **Letters:** `A–Z`, `Ñ`, `Ä`, `Ö`, `Ü`, `Å` (`;` maps to `Ñ`)
- **Submit:** `Enter` or `Space`
- **Delete:** `Backspace`
- Max active input: 10 letters
- **Pause:** `Esc` or the pause button opens Resume / Restart / Settings / How to Play / Quit; `Enter`/`Space`/`Escape` resumes
- **Retry:** press `R` on the Game Over screen to retry instantly
- **Controls:** top-right buttons open Settings (menu) or Pause (gameplay), toggle fullscreen and music/effects; the `X` button aborts a run back to the menu
- **Auto-pause:** switching tabs or losing window focus also pauses the game

### Modern HD Presentation

The gameplay rules and timings stay faithful to the original Flash game, while the presentation layer has been refreshed:

- Crisp **2× internal rendering** (1250×1020 canvas) with the original **625×510 logical layout** scaled with `Phaser.Scale.FIT`
- Redrawn vector library backgrounds for the menu and gameplay scenes
- Modern glass-and-brass HUD cards, frame, control buttons, `LIMIT` sign, vector keycaps, paper word cards, `SPECIAL` power-book shelf/callout, animated level-complete summary (with happy/sad face beat), and animated game-over panel
- Original-style transition animations: level card wiggle, score count-up, and HUD progress retraction when starting the next level
- Original character/hand/typewriter animations, book tags, paper towers, arrows, indicators, and effects retained for gameplay fidelity
- Modern quality-of-life: persistent personal bests and lifetime stats (games, words, best streak, accuracy), `NEW BEST!` badge and `+X over previous best`, Settings panel with volume sliders, reduced-motion and high-contrast modes, How to Play overlay, manual pause menu with restart/quit, `R` retry, auto-pause on focus loss, remembered audio settings, and a fullscreen toggle

### Original Mechanics

- **Prefix highlighting** — matching words highlight and the typed letters change color
- **Wrong submission** — matching candidate words speed up (×2, or ×12 for black words) and the streak resets
- **LIMIT** — words hitting the floor fill the bad paper stack; reach the level limit and the game ends
- **PROGRESS** — correct words fill the good paper stack; complete the level target to advance
- **Streak states** — `GOOD`, `GREAT`, `PERFECT`, `FANTASTIC`… with `IN A ROW` checkpoints every 10 through 850; higher states add score per letter
- **Level complete** — accuracy bonus and an error-free bonus are added to your score

### Word Types

| Type   | Unlock  | Weight | Effect                         |
| ------ | ------- | ------ | ------------------------------ |
| Normal | Level 1 | 80%    | Standard word                  |
| Black  | Level 2 | 10%    | Error speed-up ×12; white text |
| Fire   | Level 3 | 2%     | Bonus word → **FIRE** book     |
| Frío   | Level 4 | 3%     | Bonus word → **ICE** book      |
| Slow   | Level 5 | 3%     | Bonus word → **SLOW** book     |
| Vida   | Level 6 | 3%     | Bonus word → **WIND** book     |

At levels 2–6, every 5th generated word is the level's magic word. Completing a bonus word turns it into a book in the library (up to 6 at once). Type the book's word to cast its power:

| Book     | Power                                                                   |
| -------- | ----------------------------------------------------------------------- |
| **FIRE** | Burns every falling word (no points, no lost-word penalty)              |
| **ICE**  | Freezes all words for 8 seconds, pauses spawning, resumes automatically |
| **SLOW** | Slows words ×2 for 12 seconds; new words are slowed too                 |
| **WIND** | Resets the lost-word LIMIT counter and paper stack                      |

---

## 🚀 Quick Start

Requires **Node.js 24+** (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Open http://localhost:3000 in your browser. No environment variables or backend services are required.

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
npm run compare        # Build + run original SWF vs modern HD side-by-side
npm run original       # Serve existing dist/ + original SWF comparison server
```

### Compare With the Original

With the local SWF at `reference/typing-maniac.swf` (git-ignored), run:

```bash
npm run compare
```

This builds the modern game and serves a side-by-side page at `http://127.0.0.1:8090/`: the original SWF in Ruffle on the left and the modern HD build on the right. Ruffle loads from `unpkg.com` (internet required); click the original player once to enable audio, then click PLAY. Use `npm run original` to reuse an existing `dist/` build.

---

## 🛠️ Tech Stack

| Component   | Technology                                      |
| ----------- | ----------------------------------------------- |
| Language    | [TypeScript 6](https://www.typescriptlang.org/) |
| Game Engine | [Phaser 4](https://phaser.io/)                  |
| Bundler     | [Vite 8](https://vitejs.dev/)                   |
| Unit Tests  | [Vitest](https://vitest.dev/) (V8 coverage)     |
| E2E Tests   | [Playwright](https://playwright.dev/)           |
| Quality     | ESLint + Prettier + strict TypeScript           |

Gameplay is authored in the original **625×510** logical stage coordinates while rendered on a **1250×1020** canvas (Phaser 4 has no `resolution` option, so the camera zooms 2× and `Phaser.Scale.FIT` scales the result down).

---

## 🏗️ Project Structure

```
.
├── src/
│   ├── main.ts                  # Entry point
│   └── game/
│       ├── bootstrap.ts         # Phaser config (1250×1020 backing, 625×510 logical, FIT)
│       ├── scenes/              # BootScene, MenuScene, GameScene
│       ├── config/              # Original constants + level/difficulty rules
│       ├── core/                # Deterministic RNG, signals, state machine, dictionary, records/storage
│       ├── audio/               # GameAudio (music/SFX) + persisted toggle settings
│       ├── words/               # Word types, weights, magic-word rule
│       ├── scoring/             # Streak/combo model, level summary, word score
│       ├── gameplay/            # FallingWord, wordMotion, BookTag, BonusFlight, FrameEffect, bookStack, powerRules
│       ├── ui/                  # CharacterView, chrome/HUD/theme, overlays, pause, book shelf, status mirror
│       └── assets/              # Asset manifest/loader + generated manifests
├── public/assets/original/      # Curated original sprites, sounds, fonts, data
├── public/assets/modern/        # Generated modern HD vector backgrounds
├── scripts/
│   ├── curate-original-assets.mjs  # Rebuild curated assets from reference/
│   └── generate-modern-assets.mjs  # Regenerate modern HD vector backgrounds
│   └── serve-original.mjs          # Compare server: original SWF (Ruffle) vs modern dist/
├── docs/ORIGINAL_SPEC.md        # Reverse-engineered original spec
├── tests/
│   ├── unit/                    # Vitest unit tests
│   └── game.spec.ts             # Playwright end-to-end tests
├── .github/                     # CI workflows, issue/PR templates, CODEOWNERS
└── reference/                   # Local-only SWF, decompiled AS3, raw exports (git-ignored)
```

### Reference Material & Asset Curation

The original SWF and decompiled ActionScript are kept locally under `reference/` (git-ignored). The game ships only the curated assets under `public/assets/original/`.

See `docs/ORIGINAL_SPEC.md` for all extracted constants, mechanics, timings, and asset notes. To re-extract from the original SWF, place the reference files under `reference/` and run:

```bash
pip install pillow   # required by scripts/pack-original-sprites.py
node scripts/curate-original-assets.mjs
```

The curation script packs curated frames into 2x-upscaled spritesheets under `public/assets/original/sprites/sheets/` (14 sheets, split where needed to stay under 4096px).

FFDec's baked dynamic-text placeholder glyphs (such as the `M`s in the original typewriter-key frames) are avoided by not shipping those key sprites: the active-word display is drawn with modern vector keycaps in code.

The modern HD vector backgrounds under `public/assets/modern/` are original to this project and can be regenerated with:

```bash
node scripts/generate-modern-assets.mjs
└── serve-original.mjs          # Compare server: original SWF (Ruffle) vs modern dist/
```

---

## 🧪 Development Hooks

- `?seed=1` — deterministic RNG sequence for reproducible play/testing
- `?debugBooks=fire,ice,slow,wind` — preload books (stripped from normal production builds; enabled in Playwright test builds)
- `?debugFlight=FIRE` — trigger a bonus conversion flight (stripped from normal production builds; enabled in Playwright test builds)

---

## 🤝 Contributing & Security

- See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks, asset rules, and PR workflow.
- Report security issues privately per [SECURITY.md](SECURITY.md).
- Original game asset provenance is documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## 📜 License

[CC BY-NC 4.0](LICENSE) - Free for personal and educational use. Commercial use prohibited. This license covers the project's original code; original Typing Maniac assets remain the property of their respective rights holders (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).

---

<div align="center">

_Inspired by the original Typing Maniac by MetroGames_

</div>
