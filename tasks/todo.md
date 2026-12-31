# Typewright - Task Board

**Branch:** `refactor/recreate-original`
**Direction:** Clean-room modern HD typing game with classic arcade mechanics and English-only runtime/assets.
**Spec:** `docs/GAME_SPEC.md`
**Compare:** `npm run compare` (optional local reference SWF in Ruffle vs modern `dist/` side-by-side)

## Current Priorities

- [ ] No required follow-ups; further polish is opportunistic.

## Completed

- Classic gameplay recreation: level rules, English open-word dictionary (245,880 words from public-domain `dwyl/english-words`), deterministic RNG order, word types/weights, scoring, streak states, bonus books, FIRE/ICE/SLOW/WIND powers, level progression, game over flow.
- Hybrid HD presentation: 1250x1020 backing canvas with 2x camera zoom and 625x510 logical coordinates; vector menu/gameplay backgrounds, frame/chrome, HUD cards, LIMIT sign, word cards, keycaps, overlays.
- Clean-room assets: Gemini-generated state-based character poses (`process-character-poses.py`, 7 poses), desk/typewriter props (`process-scene-props.py`), and typing hands with code-driven taps (`process-hands.py`) + procedurally drawn effects/towers sheets (`generate-clean-sprites.py`, 8 sheets), synthesized WAV music/SFX (`generate-clean-audio.py`, 37 cues), English UI JSON + public-domain word dictionary (`generate-clean-data.py`), original modern SVG backgrounds; system font stacks with no bundled font files.
- Animations/audio: character/hand frame animations, paper towers/indicators, bonus flights/effects, score count-up + card wiggle, level-complete intro/counters/face/ENTER-skip, next-level transition, game-over loss animations + panel drop; full clean-room audio cues.
- Modern QoL: `SPECIAL` power-book shelf + first-use callout, persisted best score/level + `NEW BEST!`, lifetime stats, settings panel with volume sliders + reduced-motion/high-contrast, How to Play overlay, manual pause menu, `R` retry, auto-pause, fullscreen toggle, loading card.
- Tooling: `npm run assets`, optional `npm run compare`/`original`, Prettier/ESLint/strict TS, Vitest coverage, Playwright status-driven e2e tests, CI/community docs.
- Cleanup/refactor: split `GameAudio` + `CharacterView` out of `GameScene`; extracted pure `WordMotion`, `computeWordScore`, settings/stats/records helpers with unit tests; removed reference extraction scripts and original asset/font files.
- Branding/licensing: renamed game to Typewright, storage keys `typewright:*`, English-only data keys/identifiers/comments/docs; rewrote `THIRD_PARTY_NOTICES.md` and replaced `docs/ORIGINAL_SPEC.md` with English `docs/GAME_SPEC.md`.

## Verification

```bash
npm run verify      # format:check + lint + typecheck + unit + build
npm run test        # Playwright e2e (requires npx playwright install chromium)
npm run assets      # Regenerate clean-room assets (requires Python 3 + Pillow)
```
