# Contributing to Typewright

Thanks for helping improve the project! Typewright is a clean-room modern HD typing game: preserve classic gameplay behavior (rules, constants, RNG order, scoring, timings), while keeping all code, data, comments, and assets English-only and originally licensed.

## Getting Started

```bash
npm ci
npm run dev
```

Run `npm run verify` before opening a PR; for user-flow changes also run `npm test` (requires Playwright browsers via `npx playwright install chromium`).

## Code Guidelines

- Keep pure game logic framework-independent and covered by Vitest unit tests.
- Scenes/views own Phaser presentation; clean up timers, tweens, and input listeners on shutdown.
- Preserve 625x510 stage coordinates, deterministic RNG order, and constants in `src/game/config/`.
- Use asset helpers in `src/game/assets/manifest.ts`; do not hardcode asset paths.
- Use `npm run format` (Prettier) and keep imports sorted (`npm run lint:fix`).
- Keep UI strings, data keys, identifiers, and comments in English.
- Do not commit `reference/`, `dist/`, `node_modules/`, test artifacts, secrets, or any proprietary/original-game assets.

## Generated Assets

Clean-room assets in `public/assets/classic/` and `src/game/assets/generated/` are produced by:

```bash
pip install pillow   # required by sprite generation
npm run assets       # data + sprites + audio
```

- `scripts/generate-clean-data.py` — English UI strings + open-licensed word dictionary (fetches `dwyl/english-words` unless `--wordlist` is passed)
- `scripts/generate-clean-sprites.py` — procedural tower/indicator/effect 2x spritesheets from `scripts/clean-assets/sprite-layout.json`
- `scripts/process-character-poses.py` — chroma-keys/aligns the 7 character pose source JPEGs in `scripts/clean-assets/character-poses/`
- `scripts/process-scene-props.py` — chroma-keys/aligns the desk/typewriter source art in `scripts/clean-assets/scene-props/`
- `scripts/process-hands.py` — chroma-keys/splits the left/right typing hand source in `scripts/clean-assets/hands/`
- `scripts/generate-clean-audio.py` — synthesized WAV music/SFX (`--check` validates output)

Change the generators or their specs rather than editing generated files by hand. Runtime sprites are drawn at `ORIGINAL_SPRITE_DISPLAY_SCALE` (0.5) because sheets are packed at 2x.

## Branching & Commits

- Branch from `master`; do not commit directly to `master`.
- Use conventional commits: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`.
- Keep changes focused and explain behavior changes in the PR.
- Bump the package version and update `CHANGELOG.md` only when preparing a merge/release.

## Reporting Bugs

Open an issue with reproduction steps (browser, URL/seed, expected vs actual) or use the PR workflow with a clear description and evidence. For security issues, follow [SECURITY.md](SECURITY.md).
