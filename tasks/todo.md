# Typing Maniac — Task Board

**Branch:** `refactor/recreate-original`
**Direction:** Hybrid HD recreation — original gameplay mechanics/timing/RNG/audio fidelity with modern vector presentation.
**Spec:** `docs/ORIGINAL_SPEC.md`
**Compare:** `npm run compare` (original SWF in Ruffle vs modern `dist/` side-by-side)

## Current Priorities

- [ ] **Asset pipeline:** pack per-group sprite frames into atlases/spritesheets and lazy-load gameplay assets/sounds after the menu (current boot preloads 611 frames + 37 sounds).
- [ ] **Overlay cleanup:** extract shared `PressEnterPrompt`/overlay helpers used by level-complete and game-over panels.
- [ ] **E2E speed:** add dev-only test hooks to shorten countdown/spawn/game-over waits without removing the real-flow coverage.
- [ ] **Optional visual polish:** redraw/upscale remaining 1× gameplay sprites (character/effects/towers) if a more unified HD look is wanted.

## Completed

- Core original recreation: level rules, dictionary (27,963 words), RNG order, word types/weights, scoring, streak states, bonus books, FIRE/ICE/SLOW/WIND powers, level progression, game over flow.
- Hybrid HD presentation: 1250×1020 backing canvas with 2× camera zoom and 625×510 logical coordinates; vector menu/gameplay backgrounds, frame/chrome, HUD cards, LIMIT sign, word cards, keycaps, overlays.
- Original animations/audio: character/hand frame animations, paper towers/indicators, bonus flights/effects, score count-up + card wiggle, level-complete intro/counters/smiley/ENTER-skip, next-level transition, game-over loss animations + panel drop.
- Modern QoL: `SPECIAL` power-book shelf + first-use callout, persisted best score/level + `NEW BEST!`, auto-pause on blur/tab hide, persisted audio toggles, fullscreen toggle.
- Tooling: `npm run compare`/`original`, Prettier/ESLint/strict TS, Vitest coverage, Playwright status-driven e2e tests, CI/community docs.
- Cleanup/refactor: pruned unused sprites/fonts/sounds/constants; split `GameAudio` + `CharacterView` out of `GameScene`; extracted pure `WordMotion` + `computeWordScore` with unit tests; refreshed agent docs.

## Verification

```bash
npm run verify      # format:check + lint + typecheck + unit + build
npm run test        # Playwright e2e (requires npx playwright install chromium)
```
