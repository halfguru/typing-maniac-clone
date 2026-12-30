# Typing Maniac — Task Board

**Branch:** `refactor/recreate-original`
**Direction:** Hybrid HD recreation — original gameplay mechanics/timing/RNG/audio fidelity with modern vector presentation.
**Spec:** `docs/ORIGINAL_SPEC.md`
**Compare:** `npm run compare` (original SWF in Ruffle vs modern `dist/` side-by-side)

## Current Priorities

- [ ] No required follow-ups; further polish is opportunistic (e.g. bespoke vector redraws if ever desired).

## Completed

- Core original recreation: level rules, dictionary (27,963 words), RNG order, word types/weights, scoring, streak states, bonus books, FIRE/ICE/SLOW/WIND powers, level progression, game over flow.
- Hybrid HD presentation: 1250×1020 backing canvas with 2× camera zoom and 625×510 logical coordinates; vector menu/gameplay backgrounds, frame/chrome, HUD cards, LIMIT sign, word cards, keycaps, overlays.
- Original animations/audio: character/hand frame animations, paper towers/indicators, bonus flights/effects, score count-up + card wiggle, level-complete intro/counters/smiley/ENTER-skip, next-level transition, game-over loss animations + panel drop.
- Modern QoL: `SPECIAL` power-book shelf + first-use callout, persisted best score/level + `NEW BEST!`, auto-pause on blur/tab hide, persisted audio toggles, fullscreen toggle.
- Tooling: `npm run compare`/`original`, Prettier/ESLint/strict TS, Vitest coverage, Playwright status-driven e2e tests, CI/community docs.
- Cleanup/refactor: pruned unused sprites/fonts/sounds/constants; split `GameAudio` + `CharacterView` out of `GameScene`; extracted pure `WordMotion` + `computeWordScore` with unit tests; refreshed agent docs.
- Asset pipeline: curated frames packed into 12 spritesheets (~3.7 MB -> ~1.4 MB); menu preloads only menu background/music, gameplay sheets/background/sounds lazy-load in `GameScene.preload`.
- Overlay cleanup: shared `PressEnterPrompt` used by level-complete and game-over overlays.
- E2E speed: dev-only `?debugFast=1` shortens countdown/spawn/descent without changing RNG order; real-timing countdown test kept.
- QoL fixes: `LIMIT` towers/bars/badges animate on increase (250ms) and decrease (800ms); power-book stack spacing increased to 20px so labels no longer overlap; shelf/hint repositioned to fit.
- Loading card: first Play click shows a modern `LOADING LIBRARY` progress card (`GameLoadingOverlay`) while gameplay assets lazy-load; skipped on replays when cached.
- HD sprites: original gameplay sprites upscaled 2x with Lanczos + 256-colour quantization, packed into 14 sheets (4096px-capped, characters split into 3 parts) at ~1.4 MB total; drawn at 0.5 scale to match the 2x backing canvas.
- Pause & overlays: manual pause (`Esc` / chrome button, never letter keys) with Resume/Restart/Settings/How to Play/Quit, shared `PillButton`, `SettingsPanel` (menu gear + pause), `HelpOverlay` (menu button, `?`/`F1`, pause), and `R` retry on game over.
- Settings & accessibility: persisted music/effects volume sliders alongside quick toggles (`typing-maniac:audio:v1`), reduced-motion (skips big intros/bounces/pulses/wiggles), high-contrast word cards/LIMIT badges/power-book labels applied live (`typing-maniac:display:v1`).
- Lifetime stats: persisted games played, total words, best streak, best accuracy, total score (`typing-maniac:stats:v1`); shown on menu and game-over run summary with `+X over previous best`.

## Verification

```bash
npm run verify      # format:check + lint + typecheck + unit + build
npm run test        # Playwright e2e (requires npx playwright install chromium)
```
