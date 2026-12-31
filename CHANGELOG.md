# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed (clean-room asset pass)

- Renamed the project to **Typewright** and updated package metadata, UI branding, docs, and localStorage keys (`typewright:*`)
- Replaced all original-game assets with original/clean-room equivalents: procedural 2x sprite sheets (`scripts/generate-clean-sprites.py`), synthesized WAV music/SFX (`scripts/generate-clean-audio.py`), English UI JSON, and a public-domain word dictionary from `dwyl/english-words` (Unlicense) via `scripts/generate-clean-data.py`
- Added original Gemini-generated character pose art (neutral, blink, relaxed, angry, celebrate, loss poses) processed into a chroma-keyed 2x pose sheet; `CharacterView` now uses state poses with code-driven blink/bob/shake/bounce/loss motion, while hands/desk/typewriter/effects stay procedural
- Replaced the procedural desk/typewriter with original Gemini-generated prop art processed into chroma-keyed 2x PNGs (`scripts/process-scene-props.py`, `sceneProps.generated.ts`); adjusted prop frames/offsets and hand position to fit the new typewriter
- Removed the old procedural desk/typewriter/character frames from the sprite layout (now 9 sheets, 399 frames)
- Replaced the crude procedural hand sprites and 48-frame hand animations with an original Gemini-generated left/right hand pair (`scripts/process-hands.py`, `hands.generated.ts`) and code-driven tap dips keyed to letter/submit/delete; sprite layout is now 8 sheets, 351 frames
- Removed bundled commercial fonts; switched to system font stacks (no font files shipped)
- Removed reference asset-extraction scripts; clean assets are reproducible with `npm run assets` (Python 3 + Pillow) without local reference files
- Translated all runtime data keys, word-type identifiers, comments, docs, and UI wording to English; removed Spanish accented input mappings
- Rewrote `THIRD_PARTY_NOTICES.md` and replaced `docs/ORIGINAL_SPEC.md` with English `docs/GAME_SPEC.md`; refreshed crop/provenance docs and screenshot

### Added

- Hybrid HD presentation layer: generated vector library backgrounds for the menu and gameplay, glass-and-brass frame, modern HUD level/score cards, `LIMIT` sign, paper word cards, vector level-complete summary, and game-over overlay
- Crisp 2× internal rendering (`1250×1020` canvas, 2× camera zoom) while preserving the original `625×510` logical gameplay coordinates
- Interactive top-right chrome controls for music, sound effects, and abort-to-menu (with shared audio toggle state)
- `scripts/generate-modern-assets.mjs` to regenerate the modern SVG backgrounds

### Changed

- `FallingWord` now renders vector word cards with type-specific palettes and matched/frozen/correct/burnt states instead of the original parchment bitmaps
- Replaced the covered bitmap percentage arrows with modern vector percentage badges flanking the `LIMIT` sign
- Replaced the active-word typewriter key strip with modern vector keycaps and removed the original `teclas_*` key-frame assets/cleaner (eliminates leftover FFDec placeholder `M` glyphs)
- Level-complete summary now animates like the original: 2s elastic/alpha panel intro, sequential accuracy/bonus/total count-ups with tick sound, happy/sad face beat (happy on 100% accuracy), and Enter-to-skip then Enter-to-continue
- Added next-level transition: level card wiggle, score count-up over 10 frames, tower/badge retraction over 800ms with `baja fila libros` sound
- Added animated game-over overlay (`YOU LOST!` panel drops and bounces in before the prompt appears)
- Added a modern `SPECIAL` power-book bookcase niche on the right shelf plus the first-use tutorial callout (shown when the first power book is ready, dismissed on first use)
- Added persistent local best score/level (`localStorage`), menu best-score display, and a `NEW BEST!` badge on the game-over panel
- Added auto-pause on window blur/tab hide with a modern `PAUSED` overlay (resume with Enter/Space/Escape or click) and `paused` status phase
- Persisted music/effects toggle settings in `localStorage`
- Added a fullscreen toggle button to the top-right controls
- Added unit tests for record parsing/updating and storage-failure handling
- Added `npm run compare` / `npm run original` dev server to run the original SWF in Ruffle side-by-side with the modern build
- Pruned unused curated original assets: sprites 736→611 frames (removed screen/menu, parchment, legacy UI, arrows, single-frame character/hand groups), sounds 78→37 files / 95→37 cues, fonts 7→3, and removed dead constants
- Packed curated sprite frames into 12 spritesheets (`scripts/pack-original-sprites.py`) and lazy-loaded gameplay sheets/background/sounds in `GameScene.preload`; `BootScene` now preloads only the menu background and menu music
- Extracted shared `PressEnterPrompt` used by level-complete and game-over overlays
- Added dev-only `?debugFast=1` hook (shorter countdown, capped spawn/descent; RNG order preserved) to speed e2e runs
- Animated `LIMIT` towers/bars/badges on increase (250ms) and decrease (800ms); increased power-book stack spacing to 20px and repositioned shelf/hint to stop stacked labels overlapping
- Added a modern `LOADING LIBRARY` progress card (`GameLoadingOverlay`) during the first Play click lazy-load; skipped on cached replays
- Upscaled curated original gameplay sprites 2x (Lanczos, 256-colour palette) and packed them into 14 sheets capped at 4096px (`characters` split into `characters_1..3`); drawn at 0.5 scale for sharper HD rendering at ~1.4 MB total
- Added `#game-status` `data-active-word-list` and stabilized the level/streak e2e test against spawn-vs-type RNG timing; `?debugFast=1` now caps descent at 3s

### Added (QoL batch)

- Manual pause via `Esc` or the chrome pause button with Resume, Restart, Settings, How to Play, and Quit to Menu actions; `R` retries directly from Game Over (letter keys like `P` remain reserved for typing)
- Settings panel (menu gear and pause menu) with persisted music/effects volume sliders alongside the quick toggles, plus reduced-motion and high-contrast accessibility toggles applied live (`Hud`, `BookTag`, `FallingWord`, and overlays)
- How to Play overlay (`HelpOverlay`) reachable from the menu button, `?`/`F1`, and the pause menu
- Lifetime stats (`typing-maniac:stats:v1`): games played, total words, best streak, best accuracy, total score; menu stats line, game-over run summary, and `+X over previous best`
- Shared `PillButton` UI helper and `#game-status` `data-overlay` (`settings`/`help`) for e2e assertions; unit tests for audio/display settings and stats (58 unit tests, 13 e2e tests)
- Refactored `GameScene`: extracted `GameAudio` (music priority/SFX) and `CharacterView` (character/hands/keycaps/loss animations); extracted pure `WordMotion` + `computeWordScore` with unit tests
- Rewrote `tasks/todo.md` / `tasks/lessons.md` and refreshed AGENTS/CONTRIBUTING/ORIGINAL_SPEC to match the current hybrid HD codebase
- Successful-word scoring now counts up over the original 10-frame duration and wiggles the score card (restarting cleanly if more points arrive mid-count); level-complete prompt renders `PRESS <ENTER> TO CONTINUE` with a pulsing highlighted `<ENTER>`
- Moved the level-complete happy/sad face next to the `ERROR FREE BONUS` row to match the original scroll layout
- Made the stage frame an opaque rounded border band drawn above gameplay content so falling words emerge from behind the top border instead of appearing above it
- Added the original game-over character animations (bend-down or paper-throw loss animations with loss SFX), with the game-over panel appearing after the character animation plays
- Fixed canvas double-centering (Phaser `autoCenter` + flexbox) so the game is properly centered in the browser
- Game-over continue prompt now matches the level-complete prompt: `PRESS <ENTER> TO CONTINUE` with pulsing highlighted `<ENTER>`
- Text objects now render at 2× texture resolution (`hdTextStyle`) so word cards, HUD, menu, and overlays stay crisp under the HD camera zoom
- Fonts are now loaded before the menu starts, enabling crisp loaded typography across the UI
- README, AGENTS.md, `docs/ORIGINAL_SPEC.md`, and third-party notices document the hybrid fidelity approach and original modern assets

## [2.0.0] - 2026-12-30

### Changed

- Rebuilt the game as a faithful recreation of the original Flash Typing Maniac using the decompiled ActionScript as the source of truth (`docs/ORIGINAL_SPEC.md`)
- Ported original mechanics: 625×510 stage, original 27,963-word dictionary, level/difficulty rules, word types and weights, magic-word rule, scoring and streak states, level-complete bonuses, library books, and FIRE/ICE/SLOW/WIND powers
- Added curated original sprites, sounds, fonts, and text assets under `public/assets/original/`
- Added deterministic Park–Miller RNG, typed events/state machine, Vitest unit tests, and rewritten Playwright smoke tests
- Added HUD with original paper towers, percent arrows, indicators, and level/score plates
- Added original bonus conversion flight, power effect animations, character/hand typing animations, and per-key active word rendering
- Removed clone-only themes, wizard renderer, Supabase auth/leaderboard, Sentry, PostHog, dotenv, and related dependencies/workflows configuration
- Upgraded toolchain: Phaser 4.3, TypeScript 6.0, Vite 8.4, Vitest 5.1, Playwright 1.66, ESLint 10, typescript-eslint 8.79, simple-import-sort 14, Terser 5.51 (TypeScript 7 deferred until typescript-eslint supports it)
- Updated documentation, AGENTS.md, and CI workflows for the new architecture

### Added

- Unit test coverage reporting with 80% thresholds across pure game logic (`npm run test:coverage`)
- Prettier formatting (`npm run format` / `format:check`), `.editorconfig`, and stricter TypeScript settings (ES2023, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `erasableSyntaxOnly`)
- Accessible `#game-status` live region and canvas ARIA attributes
- Playwright status-driven tests covering menu, countdown, scoring, level completion, 10 IN A ROW streak, powers, and game over (runs against a production preview build)
- Pure helper modules for book stack rules, power timing windows, and level summaries with unit tests
- `CONTRIBUTING.md`, `SECURITY.md`, GitHub issue/PR templates, `CODEOWNERS`, and `THIRD_PARTY_NOTICES.md`
- CI hardening: Node 24, concurrency cancellation, least-privilege job permissions, pinned GitHub Actions SHAs, format/type/unit/build/e2e gates, Renovate supply-chain settings
- Faster Vite build with built-in Oxc minifier and a separate Phaser vendor chunk

## [1.0.1] - 2026-03-02

### Fixed

- Restore words per level to 8 for levels 1-2 (was accidentally set to 1)

## [1.0.0] - 2026-03-01

### Added

- Phaser 3 + TypeScript browser game with Vite build system
- Two visual themes: Cyberpunk (default) and Alchemist
- Supabase authentication (Google, Facebook, Guest) - optional
- Global leaderboard with Supabase backend - optional
- Local leaderboard fallback when Supabase not configured
- Sentry error tracking - optional
- PostHog analytics - optional
- Audio system with typing sounds, power-ups, and music
- Settings scene with volume controls
- Interactive tutorial
- Power-ups: Fire, Ice, Slow, Wind
- Smooth scene transitions
- Footer with GitHub link in menu
- CI workflow for GitHub releases

### Fixed

- Black screen when restarting game after game over (corrupted UIScene.updatePowerBoxes)
