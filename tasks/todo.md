# Plan: Faithful Typing Maniac Recreation (Original SWF → Modern Stack)

**Branch:** `refactor/recreate-original`
**Goal:** Rebuild the game from the decompiled original source so gameplay, pacing, scoring, UI, audio, and assets match the original Typing Maniac as closely as possible, using TypeScript + Vite + Phaser instead of Flash.

> Status: **Phase 0–2 complete — ready for Phase 3 (implementation slices)**
> Spec: `docs/ORIGINAL_SPEC.md`

## Guiding Rules

- The decompiled source in `reference/decompiled/scripts/` is the source of truth.
- Prefer 1:1 behavior/constants over "improvements"; no invented mechanics.
- Keep `reference/` (SWF, decompiled scripts, extracted assets) out of git.
- Keep changes phased and verifiable; compare against the original running in Ruffle.
- Preserve original 625×510 / 30 FPS presentation, scaled responsively.

## Confirmed Decisions

1. **Stack:** keep existing Vite 8 + TypeScript 5 + Phaser 3, with original assets extracted from the SWF.
2. **Scope:** remove/replace clone-specific features (alchemist/cyberpunk themes, WizardRenderer, added power-ups/UI) from the gameplay path; optional observability/auth/leaderboards only if explicitly kept.
3. **Art/audio:** reuse assets extracted from the original SWF (graphics, sprites, sounds, texts/dictionaries).

## Phase 0 — Preparation

- [x] Add `reference/` to `.gitignore` so the SWF and decompiled source are never committed
- [x] Confirm baseline builds (`npm run lint`, `npx tsc --noEmit`, `npm run build`) — pass after `npm ci`

## Phase 1 — Reverse-Engineer the Original into a Spec

- [x] Extract all embedded assets with FFDec (graphics SWF, sounds SWF, dictionary, texts, scripts, symbol-class maps)
- [x] Document exact stage/game constants from `ConfiguracionDelJuego` and `ConfiguracionDeNivel`
- [x] Document game flow and state transitions (menu → countdown → gameplay → level complete → game over)
- [x] Document word types and spawn logic: normal, negra, fuego, frío, lento, vida, bonus, libro
- [x] Document scoring, combo/streak states, accuracy/perfect bonuses, level progression rules
- [x] Document active-word typing behavior (matching, errors, Enter/Space submission, Backspace, max letters, hand prompts)
- [x] Document library/bookshelf mode, bonus mechanics, power durations/effects, lives
- [x] Extract dictionary (27,963 words) and localized strings from the SWF resources
- [x] Map sound cues and music tracks to gameplay events
- [x] Write findings into `docs/ORIGINAL_SPEC.md` (single reference for implementation + tests)

## Phase 1 Follow-ups (before or during Phase 2)

- [x] Establish exact registration offsets for curated sprite frames (SWF symbol bounds; holder origin = 314,260)
- [ ] Confirm integer truncation vs decimal behavior for `ReglaDeTiempoDeBajada` in Ruffle
- [ ] Decide offline game-over return flow (original MindJolt score posting unavailable)
- [ ] Decide fidelity level for `MenuMC_MindJolt` (animated 34-frame menu vs minimal Play screen)
- [x] Curate/optimize required original assets into `public/assets/original/` (core set committed; expand as slices need more)
- [ ] Calibrate `screen.menu` frame offset against Ruffle (computed bounds differ slightly from FFDec canvas)

## Phase 2 — Architecture & Asset Pipeline

- [x] Define new `src/game/` structure mirroring original domains:
  - `config/` (constants, level rules)
  - `core/` (RNG, events, state machine, dictionary)
  - `words/` (word types, magic-word rule)
  - `scoring/`, `library/`, `bonus/`, `audio/`, `ui/` (added during Phase 3 slices)
  - `assets/` (manifest, Phaser loader, data loading)
- [x] Add deterministic `ParkMillerRng` and `RngLike` matching original LCG and range quirks
- [x] Add `Signal` and `StateMachine` primitives
- [x] Add level rule evaluator and exact original rule configs (`Rules.*`)
- [x] Add `WordDictionary` (length buckets, `nextInt() % bucket.length` selection, length clamping)
- [x] Add word-type definitions, colors, gates, weights, magic-word level mapping
- [x] Add asset curation script (`scripts/curate-original-assets.mjs`) and curated assets in `public/assets/original/`:
  - 78 sound files / 95 runtime cue mappings (`originalSounds.generated.ts`)
  - 38 curated sprite frames with offsets/dimensions (`originalSprites.generated.ts`)
  - dictionary, texts JSON, 7 original fonts
- [x] Add asset manifest (`src/game/assets/manifest.ts`), Phaser preload helper (`phaserLoader.ts`), fonts loader, data loaders (`data.ts`)
- [x] Add Vitest unit tests for RNG, rules, dictionary, word types, events/state machine (`npm run test:unit`)
- [ ] Remove/isolate clone-only systems from gameplay path — new code isolated in `src/game/`; old `src/scenes` etc. switch out in Phase 3
- [x] Keep optional backend services (Supabase/Sentry/PostHog) out of new `src/game/` core

## Phase 2 Verification

- [x] `npm run test:unit` — 20 tests pass
- [x] `npm run lint`
- [x] `npx tsc --noEmit`
- [x] `npm run build`

## Phase 3 — Implement Faithful Recreation (in verifiable slices)

- [x] Slice 1 (initial): Boot preload/data load, 625×510 stage FIT scaling, original menu screen + PLAY button, countdown
  - Old clone scenes/services/themes removed; `src/main.ts` now boots `src/game/bootstrap.ts`
  - Menu uses static original frame 30 with an English PLAY overlay/hotspot (animated 34-frame menu + exact button art still pending)
- [x] Slice 2 (initial): Core falling-word loop, active-word typing (A–Z + Ñ/Ä/Ö/Ü/Å, Enter/Space, Backspace, 10-char cap), prefix highlight, error speed-up (normal ×2, black ×12), original word generation, falling duration/slowdown/freeze primitives, desk/typewriter/character/hands, HUD, level complete panel with real stats, game over screen
  - Uses original background, desk, typewriter, character, hands, key container, parchment frames, level-complete scroll
  - Pending polish: per-key letter rendering on active container, hands/character animations, exact HUD label art, original game-over animation/cartel
- [x] Slice 4 (initial): Original level/score label plates, good/bad paper towers (15/38 frames), percent arrows (50 frames) + `%N` overlays, vertical indicators (50 frames), green 75%/red 50% tower blinking, bad-tower alarm music (`typing maniac musica estas por perder`) via priority-based music controller, full-level/game-over HUD states
  - Pending polish: old-man tutorial animations at levels 3–6, exact `VistaPasarNivel` tween timing/counters, original game-over cartel animation + lose animations
- [x] Slice 5 (initial): `StreakModel` matching original `ModeloEstadoAcertado`/`EstadoAcertado` (GOOD 1–8, GREAT 9–17, PERFECT 18–26, FANTASTIC 27–37, FANTASTIC2…, FANTASTIC9), `IN A ROW` checkpoints (10,20,…,850), BAD/MISS resets, per-state extra points per letter, state sounds, animated `GOOD`/`GREAT`/`PERFECT`/`FANTASTIC`/`BAD!`/`MISS`/`N IN A ROW` popups at word positions
- [ ] Slice 3: Remaining word types polish (all original colors/visuals), weighted pool verification, caps/level gates parity checks
- [ ] Slice 4/5 remaining: old-man tutorials, exact level-complete tweens, original popup art/text handling, game-over lose animation/cartel
- [x] Slice 6 (initial): Bonus books & powers
  - Bonus word completion (fuego/frío/lento/vida) flies to library target and converts into FIRE/ICE/SLOW/WIND book up to 6 concurrent (including pending conversions)
  - Book stack on right side (base y=40, step 14.5, drop/bounce animation, stack shift on removal)
  - Book typing/highlighting, exact book priority over falling words, activation flash/animation
  - FIRE clears all active words with burn visuals/sounds (no lost count/no direct score)
  - ICE freezes all words for 8s, pauses generator, warning sound at 5.6s, early unfreeze when no words remain, resumes generator
  - SLOW halves fall speed for 12s (stackable uses, new words inherit active slows), warning at 8.4s, accelerates on expiry
  - WIND resets lost-word LIMIT counter + HUD stacks
  - Power music priority (`typing maniac musica ice_slow` overrides base track), one-hand/relaxed character states, single-hand input feedback
  - Bonus word/black/bonus parchment tinting + readable text cover colors
  - Dev-only `?debugBooks=fire,ice,slow,wind` hook (compiled out in production) for testing powers
  - Pending polish: original book label art/cropped sprites, paper-plane conversion animation, freeze/explosion/dehielo effect sprites, wind paper-flying animation, book activation `bonus`/`bonus_parte_2` frame animations
- [x] Slice 7 (initial): Library stack polish, bonus conversion flight, original effect frames
  - Curated additional original animation frames: `bonusPlane` (1–24), `bonusBook` (94–122), `bonusCrash` (123–168) from `estadoB`; `frostBurst` (16), `fireBurst` (25), `thawEffect` (33), `paperFly` (25)
  - Replaced simple bonus tween with original paper-scroll → plane → Bezier flight → `avion_a_libro` / `avion_estrellado` sequence (`BonusFlight`)
  - Bonus flight uses original `acertas power up` sound and target re-check for book capacity; converted plane creates book at library target
  - Fire/level-up/game-over word burns now play original `fireBurst` effects at each word; frozen words also play `thawEffect`; frozen word completion plays `frostBurst`
  - WIND reset plays original `paperFly` animation from the bad stack area
  - Book labels enhanced: drop shadow, top gloss, selected white border, deeper/sinner library book activation behavior
  - Dev-only hooks `?debugBooks=…` and `?debugFlight=…` for verifying library/power/effect flows (compiled out of production)
  - Pending polish: original book ribbon art (book sprites baked Spanish labels, kept custom English `BookTag`), book activation `bonus`/`bonus_parte_2` frame art, small effect placement tuning (fireBurst/paperFly)
- [ ] Slice 8: Full audio cue/music priority behavior, hidden cheats (`SUPERNERD`, etc.), high-score persistence/offline behavior
- [ ] Slice 9: Final polish — frame timing, transitions, animations, fonts, layout parity, menu animation

### Phase 3 Verification So Far

- [x] `npm run lint`
- [x] `npx tsc --noEmit`
- [x] `npm run test:unit` — 25 tests pass (adds streak model boundaries/reset tests)
- [x] `npm run build`
- [x] Headless browser smoke check (seed=1): menu → PLAY → countdown → words spawn → type `RUSH` + Enter → score 402 + `GOOD` popup + tower/arrow/indicator update → complete level → `LEVEL COMPLETE` summary (100%, bonus 2080, perfect 2080, total 4160) → level 2 with score 7376; HUD resets; no console/page errors
- [x] Headless dev-browser power check (`?debugBooks=fire,ice,slow,wind`): books stack/display; FIRE clears active words and removes book; ICE freezes words (icy frames), relaxed character/single-hand state, 8s timer resumes; SLOW activates relaxed state after freeze; WIND consumes book; no console/page errors
- [x] Headless dev-browser conversion check (`?debugFlight=FIRE`): original scroll → plane transform, Bezier flight, `avion_a_libro` animation, FIRE book added on top of stack; fire burn effect frames rendered; WIND paper-fly effect rendered; no console/page errors
- [x] Playwright smoke tests rewritten for new game (`tests/game.spec.ts`)
- [x] Typing feedback fix: active word letters render per key slot on cleaned `teclas_n` frames (no FFDec placeholder `M`s); character normal/angry/relaxed/celebrate frame animations + per-key hand animations curated and driven from `GameScene`; verified visually in dev browser

## Phase 4 — Verification

- [ ] Unit tests for scoring, level rules, word generation probabilities, and RNG
- [ ] Playwright end-to-end flow tests (menu → play → level complete/game over)
- [ ] Side-by-side visual comparison against original SWF in Ruffle at 625×510
- [ ] Verify `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test`
- [ ] Document results and remaining parity gaps in this file

## Resolved Decisions

- Supabase auth/leaderboard, Sentry, PostHog, themes, tutorial/settings removed from the game (clone-only extras)
- Extracted original assets curated into `public/assets/original/`; raw SWF/decompiled reference kept git-ignored
- Facebook/MindJolt online integration omitted; offline flow returns to menu after game over
- Hybrid HD direction adopted: keep original gameplay rules/coordinates/data/audio fidelity, modernize presentation with HD vector backgrounds/UI instead of pixel-chasing old Flash export artifacts

## Hybrid HD Modernization (Post-v2.0)

- [x] Switch presentation to modern HD vector UI/backgrounds while preserving 625×510 logical gameplay coordinates and 30 FPS timing
- [x] Render at 2× internal resolution (1250×1020) via Phaser 4 camera zoom (`STAGE.renderScale = 2`) + `Phaser.Scale.FIT`
- [x] Generate modern vector menu/gameplay backgrounds (`scripts/generate-modern-assets.mjs` → `public/assets/modern/*.svg`)
- [x] Add modern theme/chrome/frame, top-right music/effects/abort controls, glass HUD cards, vector LIMIT sign, paper word cards, level-complete and game-over panels
- [x] Load curated fonts before menu via FontFace API so UI typography is crisp
- [x] Update README, AGENTS.md, ORIGINAL_SPEC, CHANGELOG, THIRD_PARTY_NOTICES and add e2e coverage for chrome controls/abort
- [x] Regenerate README screenshot and verify format/lint/typecheck/unit coverage/build/e2e
- [x] Add fidelity animations: level-complete count-up/smiley/Enter-skip, next-level transition, animated game-over drop, `SPECIAL` bookcase + first-use callout
- [x] Add modern QoL: persistent best score/level (`NEW BEST!`), auto-pause on focus loss, remembered audio settings, fullscreen toggle
