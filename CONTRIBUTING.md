# Contributing

Thanks for helping improve the project! This is a hybrid HD recreation of the original Flash Typing Maniac: preserve original gameplay behavior (rules, constants, RNG order, scoring, timings, wording, audio cues), while presentation uses the modern vector/HD layer unless a change is explicitly about parity.

## Setup

Requires Node.js 24+ (see `.nvmrc`).

```bash
npm ci
npm run dev
```

No environment variables or backend services are required.

## Before You Commit

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run build
```

For user-flow changes, also run `npm test` (requires Playwright browsers via `npx playwright install chromium`).

## Code Guidelines

- Source of truth: decompiled original in `reference/` and `docs/ORIGINAL_SPEC.md`.
- Keep pure game logic framework-independent and covered by Vitest unit tests.
- Scenes/views own Phaser presentation; clean up timers, tweens, and input listeners on shutdown.
- Preserve 625×510 stage coordinates, deterministic RNG order, and original constants in `src/game/config/`.
- Use the asset helpers in `src/game/assets/manifest.ts`; do not hardcode asset paths.
- Use `npm run format` (Prettier) and keep imports sorted (`npm run lint:fix`).
- Do not commit `reference/`, `dist/`, `node_modules/`, test artifacts, or secrets.

## Generated Assets

Curated assets in `public/assets/original/` and `src/game/assets/generated/` are produced by:

```bash
pip install pillow   # required by scripts/pack-original-sprites.py
node scripts/curate-original-assets.mjs
```

Change the curation script rather than editing generated files by hand. `reference/` is required for regeneration and is intentionally git-ignored. Curated sprite frames are packed into 2x-upscaled spritesheets (14 sheets, 4096px-capped) under `public/assets/original/sprites/sheets/`; runtime images scale them by 0.5.

## Branching & Commits

- Branch from `master`; do not commit directly to `master`.
- Use conventional commits: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`.
- Keep changes focused and explain behavior changes in the PR.
- Bump the package version and update `CHANGELOG.md` only when preparing a merge/release.

## Reporting Bugs

Open an issue with reproduction steps (browser, URL/seed, expected vs actual) or use the PR workflow with a clear description and evidence. For security issues, follow [SECURITY.md](SECURITY.md).
