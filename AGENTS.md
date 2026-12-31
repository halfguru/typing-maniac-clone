# AGENTS.md

Project guidance for coding agents working in this repository.

## Project

**Typewright** — an unofficial, clean-room modern HD typing game built with Phaser 4, TypeScript, and Vite. Gameplay follows classic arcade typing-game mechanics (falling words, LIMIT towers, streak states, bonus power books), while every runtime asset in this repository is original or openly licensed.

- All UI strings, data keys, code identifiers, comments, and docs are **English-only**.
- No decompiled source, SWF files, original sprites/sounds/fonts/texts, or extracted dictionaries are shipped. `reference/` is local-only and git-ignored.
- Do not introduce proprietary assets or copy expressions from other games; extend the clean-room generators instead.
- Target experience: desktop keyboard play; no backend required.

See `docs/GAME_SPEC.md` for mechanics, constants, formulas, and asset notes.

## Stack

- Node.js **24+ LTS** (see `.nvmrc`)
- Phaser **4.3**
- TypeScript **6.0** (held below 7.x: `typescript-eslint` 8.x requires `<6.1`)
- Vite **8.4** (Oxc minifier, separate Phaser vendor chunk)
- Vitest **5.1** + V8 coverage (80% thresholds on pure logic)
- Playwright **1.66**
- ESLint **10** + `typescript-eslint` + `simple-import-sort`, Prettier **3**
- Python **3 + Pillow** only for regenerating clean-room assets

## Commands

```bash
npm ci                 # Install locked dependencies
npm run dev            # Vite dev server (http://localhost:3000)
npm run build          # tsc + production build → dist/
npm run preview        # Preview production build
npm run assets         # Regenerate clean-room data, sprites, and audio
npm run compare        # Optional: build + compare local reference SWF (Ruffle) with modern build
npm run original       # Serve compare page using existing dist/
npm run typecheck      # tsc --noEmit (src, tests, configs)
npm run lint           # ESLint (src, tests, scripts, configs)
npm run lint:fix       # ESLint with autofix
npm run format         # Prettier write
npm run format:check   # Prettier check
npm run test:unit      # Vitest unit tests
npm run test:coverage  # Vitest unit tests + coverage thresholds
npm run test           # Playwright e2e (builds a preview test build)
npm run test:all       # unit + e2e
npm run test:ui        # Playwright UI mode
npm run clean          # Remove dist/coverage/test artifacts
npm run verify         # lint + typecheck + unit + build
```

Verification before finishing a change:

1. `npm run format:check`
2. `npm run lint`
3. `npm run typecheck`
4. `npm run test:unit` (or `test:coverage` for pure logic changes)
5. `npm run build` (and `npm run test` for user-flow changes)

## Architecture

```text
src/
  main.ts                     # Entry point
  game/
    bootstrap.ts              # Phaser config (1250x1020 backing / 625x510 logical, FIT scaling)
    scenes/                   # BootScene, MenuScene, GameScene
    config/                   # constants.ts, levelRules.ts
    core/                     # rng.ts, events.ts, stateMachine.ts, dictionary.ts, records.ts, stats.ts, displaySettings.ts, storage.ts
    words/                    # wordTypes.ts, weightedPicker.ts
    scoring/                  # streak.ts, levelSummary.ts, wordScore.ts
    gameplay/                 # FallingWord, wordMotion, BookTag, BonusFlight, FrameEffect, bookStack, powerRules, geometry
    audio/                    # GameAudio.ts, audioSettings.ts (music priorities/SFX + persisted toggles/volumes)
    ui/                       # CharacterView.ts, chrome.ts, Hud.ts, theme.ts, stage.ts, overlays (Pause/Settings/Help/GameLoading), PillButton, PressEnterPrompt, PowerBookShelf, status.ts
    assets/                   # manifest.ts, phaserLoader.ts, data.ts, generated/
public/assets/classic/        # Clean-room generated sprites, sounds, English data (no proprietary assets)
public/assets/modern/         # Generated modern HD vector backgrounds
scripts/
  clean-assets/               # Sprite layout spec + word-list Unlicense text
  generate-clean-data.py      # English text JSON + filtered open dictionary
  generate-clean-sprites.py   # Procedural clean-room spritesheets + sprite manifest
  generate-clean-audio.py     # Synthesized clean-room music/SFX + sound manifest
  process-character-poses.py  # Chroma-key/process character pose art into a sprite sheet
  process-scene-props.py      # Chroma-key/process Gemini desk + typewriter props
  process-hands.py            # Chroma-key/split Gemini typing hands into a 2-frame sheet
  generate-modern-assets.mjs  # Modern HD vector backgrounds
  serve-original.mjs          # Optional dev-only comparison server for local reference SWF
tests/unit/                   # Vitest pure-logic tests
tests/game.spec.ts            # Playwright e2e tests
reference/                    # Optional local-only reference material (git-ignored, never shipped)
docs/GAME_SPEC.md             # English mechanics/constants/asset spec
```

### Key invariants

- Gameplay world coordinates are holder-relative; `stage = (314 + x, 260 + y)`.
- Pure game logic (`config/`, `core/`, `words/`, `scoring/`, `gameplay/geometry`) must stay framework-independent and unit-testable.
- Scenes/views own Phaser objects and presentation.
- Balance/constants live in `src/game/config/levelRules.ts` and `constants.ts`; do not scatter magic numbers.
- Use `originalSpriteTexture(...)`, `originalSpriteSheetKey(...)`, `originalSoundKey(...)`, `originalAssetUrl(...)`, `modernAssetKey(...)`, `modernAssetUrl(...)` from `src/game/assets/manifest.ts` for asset paths/keys (the `original*` names are legacy internal identifiers for classic gameplay assets). Sprite frames live in 2x supersampled spritesheets (`ORIGINAL_SPRITE_SHEETS`), so every `scene.add.image` needs texture key, frame index, and `.setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)` (0.5) to render at logical size.
- Menu-critical assets (menu background + menu music) load in `BootScene` via `preloadMenuAssets`; gameplay spritesheets, background, and sounds load lazily in `GameScene.preload` via `preloadGameAssets`. When `needsGameAssetLoad` is true, `GameScene.preload` shows `GameLoadingOverlay` (and publishes `phase: 'loading'`) with load progress; replays from cache skip it.
- Phaser 4 has no `resolution` config: HD sharpness comes from the larger backing canvas + `configureStageCamera()` zoom. Keep all scene objects authored in logical 625x510 coordinates.
- Modern presentation lives in `src/game/ui/` (`theme.ts`, `chrome.ts`, `stage.ts`, `Hud.ts`), modern SVG backgrounds in `public/assets/modern/`, audio toggles/volumes in `src/game/audio/audioSettings.ts`, and accessibility toggles in `src/game/core/displaySettings.ts`.
- Letter/typing keys stay reserved for gameplay: `Esc` and the chrome pause button pause; never bind a letter key (e.g. `P`) as a gameplay shortcut.
- `PauseOverlay` actions (Resume/Restart/Settings/How to Play/Quit) are wired from `GameScene`; `SettingsPanel` and `HelpOverlay` are shared modal overlays used by both `MenuScene` and the paused `GameScene`. Reduced-motion skips big intros/pulses/wiggles; high contrast refreshes live via `Hud.refreshTheme()`, `BookTag.refreshTheme()`, and `FallingWord.refreshTheme()`.
- Use system font stacks in `theme.ts`; do not bundle third-party font files.
- Character art is state-based (7 poses: neutral, blink, relaxed, angry, celebrate, loseBend, loseThrow), not per-frame sheets; keep the shared source framing contract when regenerating character poses. Hands are a Gemini-generated left/right pair (`hands.png`) with code-driven tap dips keyed to letter/submit/delete; they hide during celebrate/loss.

## Assets & Clean-Room Generation

`public/assets/classic/` and `src/game/assets/generated/*` are generated from original code/specs:

```bash
pip install pillow       # required by sprite generation
npm run assets           # data + sprites + audio
```

- `scripts/generate-clean-sprites.py` reads `scripts/clean-assets/sprite-layout.json`, draws towers/indicators/effects procedurally with Pillow, writes 8 palette-quantized 2x sheets under `public/assets/classic/sprites/sheets/`, and rewrites `src/game/assets/generated/originalSprites.generated.ts`.
- `scripts/generate-clean-audio.py` synthesizes 37 WAV cues (7 music loops + 30 SFX) with the Python standard library, writes `public/assets/classic/sounds/`, and rewrites `originalSounds.generated.ts`. Use `--check` to validate output.
- `scripts/generate-clean-data.py` writes English UI JSON and filters the public-domain `dwyl/english-words` list (Unlicense, 4–10 letter lowercase words) into `public/assets/classic/data/dictionary.txt`. It fetches the list from GitHub unless `--wordlist <path>` is provided.
- `scripts/process-character-poses.py` chroma-keys the 7 original character pose JPEGs in `scripts/clean-assets/character-poses/` (generated with Google Gemini image generation/editing from original prompts), aligns them to the 235x198 logical frame, writes `public/assets/classic/character/poses.png` + `characterPoses.generated.ts`. `CharacterView` uses these state poses with code-driven blink/bob/shake/bounce/loss motion; the desk/typewriter depth (2) sits in front of the character depth (1).
- `scripts/process-scene-props.py` chroma-keys the Gemini-generated desk/typewriter source art in `scripts/clean-assets/scene-props/`, fits them into logical frames (desk 145x84; typewriter 80x52), writes `public/assets/classic/props/*.png` + `sceneProps.generated.ts`.
- `scripts/process-hands.py` chroma-keys/splits the Gemini-generated hand pair in `scripts/clean-assets/hands/hands.jpeg` into a 2-frame 30x32 logical sheet (`public/assets/classic/character/hands.png`) + `hands.generated.ts`; `CharacterView` taps left/right hands based on the key and both on submit.
- `scripts/generate-modern-assets.mjs` writes the modern HD SVG backgrounds.
- Do not hand-edit generated manifests or curated files; change the generator/spec instead. Never copy original game assets, fonts, sounds, or decompiled text into the repo.

## Dev-only Hooks

Stripped from normal production builds (`import.meta.env.DEV` or `VITE_ENABLE_DEBUG_HOOKS=true`):

- `?seed=1` — deterministic Park–Miller RNG sequence (works in all builds)
- `?debugBooks=fire,ice,slow,wind` — preload books for HUD/power checks
- `?debugFlight=FIRE` — trigger bonus scroll → plane → book conversion flight
- `?debugFast=1` — shorten countdown, cap spawn interval at 900ms and descent at 3s (RNG call order unchanged)

Playwright's preview test build sets `VITE_ENABLE_DEBUG_HOOKS=true` (see `playwright.config.ts`); regular `npm run build` does not.

## Accessible Status Mirror

`#game-status` is a visually hidden `aria-live` output updated via `publishGameStatus()` with data attributes: `data-phase` (including `paused`/`loading`), `data-overlay` (`settings`/`help`), `data-level`, `data-score`, `data-streak`, `data-streak-state`, `data-books`, `data-active-words`, `data-active-word-list`, `data-frozen`, `data-slowed`, `data-level-complete-ready`. Use it for Playwright assertions instead of fixed sleeps or canvas pixel checks. `data-active-word-list` is space-separated active words; use it when typing a word whose state depends on spawn-vs-type timing.

Modern QoL state lives in guarded localStorage helpers (`src/game/core/storage.ts`): best score/level records (`records.ts`), lifetime stats (`stats.ts`), audio toggles/volumes (`audioSettings.ts`, key `typewright:audio:v1`), and display preferences (`displaySettings.ts`, key `typewright:display:v1`). Records/stats use `typewright:records:v1` and `typewright:stats:v1`. `SettingsPanel` is available from the menu gear and pause menu; `HelpOverlay` opens from the menu button, `?`/`F1`, and pause menu. Gameplay auto-pauses on blur/tab hide and manually via `Esc` or the pause button; `R` retries from game over.

## Coding Conventions

- TypeScript strict with `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax`, `erasableSyntaxOnly`; no `any` unless unavoidable.
- Format with Prettier (`npm run format`); keep imports sorted (`npm run lint:fix`).
- Keep modules small and single-purpose; use `import type` where appropriate.
- Use Phaser modern APIs compatible with v4:
  - Existing v3 scenes/game objects/tweens/audio mostly work unchanged.
  - Do **not** use removed v3 APIs: `Pipeline`/`postFX`/`preFX`/`BitmapMask`/`Mesh`/`Plane`/`Phaser.Geom.Point`/`setTintFill()`.
  - Prefer vector graphics/crisp text for UI and overlays.
- Preserve deterministic behavior (RNG call order matters for `?seed=` tests).
- Clean up timers, tweens, and input listeners on scene shutdown.
- No new runtime dependencies without a clear need; the game has zero backend/env requirements.

## Testing

- Unit-test pure models/rules (RNG, level rules, dictionary, word types, book stack, power windows, level summary, streak states, records/stats/settings/storage helpers) with Vitest; keep pure logic at ≥80% coverage (`npm run test:coverage`).
- Playwright runs against a real preview build (debug hooks enabled for tests); interact via logical 625×510 coordinates mapped to the canvas box.
- Assert through `#game-status` data attributes and prefer polling/`expect(...).toHaveAttribute(...)` over fixed sleeps.
- Use `?seed=1` and (in test/dev builds) `?debugBooks=` / `?debugFlight=` / `?debugFast=1` for deterministic fast flows; verify visuals via screenshots when needed. With `debugFast`, spawns are capped at 900ms and descent at 3s; tests should type the active word rather than hardcoding dictionary picks.
- Add a test for every user-facing behavior change.

## Git & PR Workflow

- Work on feature branches, not `master`; run `npm run verify` and `npm test` before pushing.
- Use conventional commit messages (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`).
- Keep diffs focused; don't mix unrelated cleanup with behavior changes.
- Bump `package.json` version and update `CHANGELOG.md` only for a release/merge-ready PR, not on every commit.
- CI runs format check, lint, typecheck, unit coverage, build, and Playwright on every push/PR; GitHub Actions are pinned to SHAs and Renovate is configured without automerge.
- Never commit secrets, `.env*`, `reference/`, `dist/`, `node_modules/`, coverage reports, or test artifacts.

## Agent Operations

- Read relevant files before editing; prefer existing patterns over new abstractions.
- For multi-step work, keep a lightweight checklist in `tasks/todo.md` and record recurring corrections in `tasks/lessons.md`.
- Ask only when a decision is ambiguous or blocking; otherwise make the smallest sound change and verify it.
- Report what changed, what was verified, and any residual risks/pending items.
