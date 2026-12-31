# Typewright — Game Specification

Typewright is an unofficial, clean-room typing game built around classic arcade typing mechanics. It uses Phaser 4, TypeScript, and Vite, runs entirely in the browser with no backend, and ships only original code and procedurally generated assets.

This document summarizes the rules and constants that gameplay and tests rely on. Values live in `src/game/config/constants.ts` and `src/game/config/levelRules.ts`.

## Stage and rendering

- Logical stage: **625 × 510** at 30 FPS timing.
- Render scale: **2×** (1250 × 1020 backing canvas) with a 2× camera zoom and `Phaser.Scale.FIT`.
- Gameplay coordinates are holder-relative: `stage = (314 + x, 260 + y)`.
- World bounds: spawn X `[-145, 175]`, spawn Y `-250`, floor Y `200`, red-face line `floorY - 120 = 80`.
- Resource display: desk, typewriter, character, hands, LIMIT sign, paper towers, indicators, and percentage badges.

## Input and controls

- Valid typed letters: `A-Z`; maximum active input length 10.
- `Enter` or `Space`: submit typed word.
- `Backspace`: delete the last typed letter.
- `Esc` or the pause button: open the pause menu.
- Pause actions: Resume, Restart, Settings, How to Play, Quit to Menu; `Enter`/`Space`/`Esc` resumes.
- `R` on Game Over retries immediately; `Enter`/`Space` returns to the menu.
- `?`/`F1` opens How to Play from the menu or pause menu.
- Auto-pause on window blur or hidden tab.

## Word spawning

Each spawn cycle performs, in order:

1. Draw target word length from `Rules.wordLength` (clamped 3–10, mean starts at 4 and grows).
2. Pick a word of that length from the dictionary bucket using `rng.nextInt() % bucket.length`.
3. Increment `wordsGeneratedThisLevel`.
4. Choose word kind: at levels 2–6 every 5th generated word is the level's magic type; otherwise weighted random over unlocked types.
5. Draw max words on screen (`Rules.maxWordsOnScreen`, default 15). If at capacity, skip spawning.
6. Draw spawn X and reject the spawn if its collision box overlaps an active word's collision box at spawn Y.
7. Draw descent duration from `Rules.descentTime` and create the falling word.

Collision box width depends on word length: `<5` → 64, `<7` → 84, `<10` → 125, otherwise 175; height is 19.

### Parameter rules

`ParameterRule` mirrors the reference `int`-truncated parameter table. For each parameter, a level selects the first row whose `levelFrom <= level`; the base value increases by `increment * floor((level - levelFrom) / every)` and is clamped to `[meanMin, meanMax]` (or delta bounds). `valueWithDeviation` rolls a percentage in `[-delta, +delta]` and computes `mean + round(mean * percent / 100)`, then clamps.

| Rule                 | Rows (meanMin, meanMax, base, increment, every, levelFrom; deltaMin, deltaMax, deltaBase, deltaIncrement, deltaEvery)                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spawnInterval` (ms) | `(150, 10000, 1300, -150, 1, 1; 0, 50, 30, 0, 1)`, `(150, 10000, 850, -50, 1, 4; 0, 50, 30, 0, 1)`, `(150, 10000, 770, -20, 1, 8; 0, 50, 30, 0, 1)`, `(150, 10000, 690, -10, 1, 12; 0, 50, 30, 0, 1)` |
| `descentTime` (s)    | `(3.33, 50, 21.66, -3.33, 1, 1; 0, 60, 0, 9, 2)`, `(3.33, 50, 15, -2.66, 1, 3; 0, 60, 18, 9, 2)`, `(3.33, 50, 9.66, -1.33, 1, 5; 0, 60, 18, 9, 2)`, `(2.6, 50, 5.66, -0.6, 2, 8; 0, 60, 18, 9, 2)`    |
| `wordLength`         | `(3, 10, 4, 1, 4, 1; 0, 50, 12, 7, 4)`                                                                                                                                                                |
| `maxWordsOnScreen`   | `(5, 100, 15, 0, 1, 1)`                                                                                                                                                                               |
| `wordsToLevelUp`     | `(5, 100, 8, 2, 2, 1)`                                                                                                                                                                                |
| `wordsToLose`        | `(5, 100, 8, 2, 2, 1)`, `(5, 100, 14, 1, 2, 7)`, `(5, 100, 17, 1, 8, 13)`                                                                                                                             |

## Word types and powers

| Type     | Unlock | Weight | Effect                                             |
| -------- | ------ | ------ | -------------------------------------------------- |
| `NORMAL` | 1      | 80%    | Standard word                                      |
| `BLACK`  | 2      | 10%    | Wrong submission speeds it up by 12× instead of 2× |
| `FIRE`   | 3      | 2%     | Bonus word → FIRE book                             |
| `ICE`    | 4      | 3%     | Bonus word → ICE book                              |
| `SLOW`   | 5      | 3%     | Bonus word → SLOW book                             |
| `WIND`   | 6      | 3%     | Bonus word → WIND book                             |

Weighted pool order: `[NORMAL, FIRE, ICE, BLACK, SLOW, WIND]`. When a weighted roll happens, `roll = rng.nextInt() % totalWeight`; the first available kind whose weight exceeds the remaining roll is chosen.

Bonus words convert into library books (max 6 concurrent, including flights still pending). New books stack above the base shelf (`baseY = 40`, step 20px; newer books stack upward). Typing a book's label activates its power:

- **FIRE:** burns all falling words (no points, no lost-word penalty).
- **ICE:** freezes all words for 8s, stops spawning, resumes automatically; warning at 70% (5.6s).
- **SLOW:** multiplies remaining time by 2 for 12s; new words are also slowed; warning at 70% (8.4s).
- **WIND:** resets the lost-word count and LIMIT progress.

## Movement, errors, and scoring

- A word falls linearly from spawn Y to floor Y over its `durationSeconds`; `WordMotion` advances by frame delta and keeps position when remaining time changes.
- Wrong submission: matching candidate words (active words starting with the typed prefix) get `remainingSeconds = max(0.133, remainingSeconds / factor)`; streak resets to BAD.
- Word hitting the floor: increments lost count, resets streak to MISS, fills the bad tower and LIMIT alarm music.
- Correct word:
  - `extraPoints = normalIndex * 2` (0 for GOOD, 1 for GREAT, 2 for PERFECT, etc.).
  - `score += 10 * wordLength * (10 + extraPoints) + 2 * level`.
  - Streak states cycle GOOD (8), GREAT (8), PERFECT (8), FANTASTIC (10 per tier) with thresholds after each state's max hits; `IN A ROW` checkpoints occur at 10, 20, …, 100, then every 50 through 850.
- Level complete occurs when correct words reach `wordsToLevelUp`.

### Level summary

- `accuracy = floor(100 * correct / (correct + wrong + lost))` (0 if no words).
- `perfectRaw = 10 * (6 * wordLengthMean + 2 * level) * wordsToLevelUp`.
- `accuracyBonus = floor(accuracy * perfectRaw / 100)`.
- `perfectBonus = perfectRaw` only when accuracy is 100%; otherwise 0.
- `total = accuracyBonus + perfectBonus`.

## RNG

`ParkMillerRng` uses multiplier 16807 and modulus 2147483647. `nextIntRange(min, max)` expands the bounds by 0.4999 before rounding, matching the reference quirk. RNG call order matters for deterministic `?seed=` runs.

## Presentation & QoL

- Modern vector backgrounds, glass/brass frame, HUD cards, LIMIT sign, word cards, keycaps, overlays, Gemini-generated state-based character poses with code-driven motion, procedural gameplay sprites, and synthesized audio.
- QoL: local best score/level and lifetime stats, volume sliders, reduced motion, high contrast, How to Play overlay, pause menu, retry, auto-pause, fullscreen.
- `#game-status` exposes phase/overlay/score/streak/books/active words and related attributes for accessibility and end-to-end tests.

## Clean-room assets

All runtime assets are generated from original code in this repository:

- Character art: `scripts/process-character-poses.py` → `public/assets/classic/character/poses.png` (7 state poses from original Gemini-generated source JPEGs in `scripts/clean-assets/character-poses/`, chroma-keyed and aligned to a 235×198 logical frame).
- Scene props: `scripts/process-scene-props.py` → `public/assets/classic/props/` (desk 145×84, typewriter 80×52 logical from Gemini-generated source art in `scripts/clean-assets/scene-props/`).
- Hands: `scripts/process-hands.py` → `public/assets/classic/character/hands.png` (left/right 30×32 logical frames from Gemini-generated source art in `scripts/clean-assets/hands/`).
- Sprites: `scripts/generate-clean-sprites.py` → `public/assets/classic/sprites/sheets/` (8 sheets for towers/indicators/effects; 2× supersampled, palette-quantized, max 4096px).
- Audio: `scripts/generate-clean-audio.py` → `public/assets/classic/sounds/` (37 synthesized WAV cues: 7 music loops + 30 sound effects).
- Texts/dictionary: `scripts/generate-clean-data.py` → `public/assets/classic/data/` (English UI strings + open-licensed word list).
- Modern backgrounds: `scripts/generate-modern-assets.mjs` → `public/assets/modern/`.

`reference/` is local-only and never shipped; `npm run compare` can display a local reference SWF next to the modern build for behavioral comparison.
