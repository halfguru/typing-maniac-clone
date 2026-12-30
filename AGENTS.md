# AGENTS.md

Project guidance for coding agents working in this repository.

## Project

**Typing Maniac** — a faithful original-mechanics recreation of the Flash game with a modern HD presentation, built with Phaser 4, TypeScript, and Vite.

- The original game's decompiled ActionScript and extracted assets are the **source of truth for gameplay** (mechanics, timings, scoring, wording, word data, audio).
- Presentation is a **hybrid HD update**: modern vector backgrounds, crisp UI, glass/brass HUD, word cards, and overlays are original to this project; original character/typewriter/effect sprites are retained where animation fidelity matters.
- Keep gameplay coordinates matching the original 625×510 layout and the curated original sprites/sounds/fonts; do not pixel-chase old Flash export artifacts for new UI.
- Logical stage is **625×510**, rendered at **1250×1020** (`STAGE.renderScale = 2`) and scaled with `Phaser.Scale.FIT`; 30 FPS timing.
- Target experience: desktop keyboard play; no backend required.

See `docs/ORIGINAL_SPEC.md` for reverse-engineered mechanics, constants, formulas, and asset notes.

## Stack (December 2026)

- Node.js **24+ LTS** (see `.nvmrc`)
- Phaser **4.3**
- TypeScript **6.0** (held below 7.x: `typescript-eslint` 8.x requires `<6.1`)
- Vite **8.4** (Oxc minifier, separate Phaser vendor chunk)
- Vitest **5.1** + V8 coverage (80% thresholds on pure logic)
- Playwright **1.66**
- ESLint **10** + `typescript-eslint` + `simple-import-sort`, Prettier **3**

## Commands

```bash
npm ci                 # Install locked dependencies
npm run dev            # Vite dev server (http://localhost:3000)
npm run build          # tsc + production build → dist/
npm run preview        # Preview production build
npm run compare        # Build + serve original SWF (Ruffle) vs modern build side-by-side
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
public/assets/original/       # Curated original sprites, sounds, fonts, data (used subset only)
public/assets/modern/         # Generated modern HD vector backgrounds
scripts/                      # Asset curation + modern background generator + comparison server (dev-only)
tests/unit/                   # Vitest pure-logic tests
tests/game.spec.ts            # Playwright e2e tests
reference/                    # Local-only SWF/decompiled source/raw exports (git-ignored)
docs/ORIGINAL_SPEC.md         # Source-of-truth game spec
```

### Key invariants

- Gameplay world coordinates are holder-relative; `stage = (314 + x, 260 + y)`.
- Pure game logic (`config/`, `core/`, `words/`, `scoring/`, `gameplay/geometry`) must stay framework-independent and unit-testable.
- Scenes/views own Phaser objects and presentation.
- Original balance/constants live in `src/game/config/levelRules.ts` and `constants.ts`; do not scatter magic numbers.
- Use `originalSpriteTexture(...)`, `originalSpriteSheetKey(...)`, `originalSoundKey(...)`, `originalAssetUrl(...)`, `modernAssetKey(...)`, `modernAssetUrl(...)` from `src/game/assets/manifest.ts` for asset paths/keys. Sprite frames live in packed 2x supersampled spritesheets (`ORIGINAL_SPRITE_SHEETS`), so every `scene.add.image` needs texture key, frame index, and `.setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)` (0.5) to render at logical size.
- Menu-critical assets (menu background + menu music) load in `BootScene` via `preloadMenuAssets`; gameplay spritesheets, background, and sounds load lazily in `GameScene.preload` via `preloadGameAssets`. When `needsGameAssetLoad` is true, `GameScene.preload` shows `GameLoadingOverlay` (and publishes `phase: 'loading'`) with load progress; replays from cache skip it.
- Phaser 4 has no `resolution` config: HD sharpness comes from the larger backing canvas + `configureStageCamera()` zoom. Keep all scene objects authored in logical 625x510 coordinates.
- Modern presentation lives in `src/game/ui/` (`theme.ts`, `chrome.ts`, `stage.ts`, `Hud.ts`), modern SVG backgrounds in `public/assets/modern/` (regenerate with `node scripts/generate-modern-assets.mjs`), audio toggles/volumes in `src/game/audio/audioSettings.ts`, and accessibility toggles in `src/game/core/displaySettings.ts`. Letter/typing keys must stay reserved for gameplay: `Esc` and the chrome pause button pause; never bind a letter key (e.g. `P`) as a gameplay shortcut.
- `PauseOverlay` actions (Resume/Restart/Settings/How to Play/Quit) are wired from `GameScene`; `SettingsPanel` and `HelpOverlay` are shared modal overlays used by both `MenuScene` and the paused `GameScene`. Reduced-motion skips big intros/pulses/wiggles; high contrast refreshes live via `Hud.refreshTheme()`, `BookTag.refreshTheme()`, and `FallingWord.refreshTheme()`.

## Assets & Reference Material

- `reference/` is **git-ignored** and must never be committed (original SWF, decompiled AS3, raw FFDec exports, decrypted dictionary).
- `npm run compare` runs the original SWF locally through Ruffle (CDN) next to the modern build for visual comparison; it requires `reference/typing-maniac.swf` and an internet connection for Ruffle.
- `public/assets/original/` and `src/game/assets/generated/*` are generated by:

  ```bash
  node scripts/curate-original-assets.mjs
  ```

  Requires Python 3 with Pillow (`pip install pillow`), which `scripts/pack-original-sprites.py` uses to pack curated frames into 2x Lanczos-upsampled, 256-colour palette spritesheets under `public/assets/original/sprites/sheets/` (14 sheets; sheets over 4096px are split into numbered parts such as `characters_1..3`). Do not hand-edit generated manifests or curated files; change the curation/curation spec instead.

- FFDec bakes dynamic-text placeholder glyphs (`M`, `MMMM`, Spanish authoring text) into some exported PNGs (notably the original `teclas_*` typewriter-key frames). Those key frames are no longer curated; the active-word display uses modern vector keycaps drawn in code, which avoids the placeholder artifact entirely. Other dynamic text is overlaid/covered in code.
- Original book sprites contain baked Spanish labels; `BookTag` renders English labels in code. Preserve English runtime text.

## Dev-only Hooks

Stripped from normal production builds (`import.meta.env.DEV` or `VITE_ENABLE_DEBUG_HOOKS=true`):

- `?seed=1` — deterministic Park–Miller RNG sequence (works in all builds)
- `?debugBooks=fire,ice,slow,wind` — preload books for HUD/power checks
- `?debugFlight=FIRE` — trigger bonus scroll → plane → book conversion flight
- `?debugFast=1` — shorten countdown, cap spawn interval at 900ms and descent at 3s (RNG call order unchanged)

Playwright's preview test build sets `VITE_ENABLE_DEBUG_HOOKS=true` (see `playwright.config.ts`); regular `npm run build` does not.

## Accessible Status Mirror

`#game-status` is a visually hidden `aria-live` output updated via `publishGameStatus()` with data attributes: `data-phase` (including `paused`/`loading`), `data-overlay` (`settings`/`help`), `data-level`, `data-score`, `data-streak`, `data-streak-state`, `data-books`, `data-active-words`, `data-active-word-list`, `data-frozen`, `data-slowed`, `data-level-complete-ready`. Use it for Playwright assertions instead of fixed sleeps or canvas pixel checks. `data-active-word-list` is space-separated active words; use it when typing a word whose RNG state depends on spawn-vs-type timing.

Modern QoL state lives in small guarded localStorage helpers (`src/game/core/storage.ts`): best score/level records (`records.ts`), lifetime stats (`stats.ts`), audio toggles/volumes (`audioSettings.ts`, key `typing-maniac:audio:v1`), and display preferences (`displaySettings.ts`, key `typing-maniac:display:v1`). `SettingsPanel` is available from the menu gear and the pause menu; `HelpOverlay` opens from the menu button, `?`/`F1`, and the pause menu. Gameplay auto-pauses on window blur/tab hide and manually via `Esc` or the pause button, and resumes with Enter/Space/Escape or click; `R` retries directly from game over.

## Coding Conventions

- TypeScript strict with `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax`, `erasableSyntaxOnly`; no `any` unless unavoidable.
- Format with Prettier (`npm run format`); keep imports sorted (`npm run lint:fix`).
- Follow existing filename/style patterns; keep modules small and single-purpose; use `import type` where appropriate.
- Use `Phaser` modern APIs compatible with v4:
  - Existing v3 scenes/game objects/tweens/audio mostly work unchanged.
  - Do **not** use removed v3 APIs: `Pipeline`/`postFX`/`preFX`/`BitmapMask`/`Mesh`/`Plane`/`Phaser.Geom.Point`/`setTintFill()`.
  - Use v4 filters (`enableFilters()`, `filters.internal/external`) only where they add real value; prefer vector graphics/crisp text for new UI and overlays over bitmap effects.
- Preserve deterministic behavior (RNG order matters for `?seed=` tests).
- Clean up timers, tweens, and input listeners on scene shutdown.
- No new runtime dependencies without a clear need; the game has zero backend/env requirements.

## Testing

- Unit-test pure models/rules (RNG, level rules, dictionary, word types, book stack, power windows, level summary, streak states, records/stats/settings/storage helpers) with Vitest; keep pure logic at ≥80% coverage (`npm run test:coverage`).
- Playwright runs against a real preview build (`npm run build` with debug hooks enabled for tests); tests render to a canvas, so interact via logical 625×510 coordinates mapped to the canvas box.
- Assert through `#game-status` data attributes and prefer `expect(...).toHaveAttribute(...)` over fixed sleeps.
- Use `?seed=1` and (in test/dev builds) `?debugBooks=` / `?debugFlight=` / `?debugFast=1` for deterministic fast flows; verify visuals via screenshots when needed. With `debugFast` cap spawns at 900ms and descent at 3s so level-complete typing tests need `data-active-words > 0` rather than exactly `1`; keep descent >=3s so words do not expire mid-assertion on slow CI runners.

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
- When a bug is reported, reproduce it (seed, screenshot, logs, or failing test), find the root cause, fix it, and verify the same path again.
- Do not disable lint/type checks or tests to get green; fix the underlying issue.
- Report what changed, what was verified, and any residual risks/pending items.
