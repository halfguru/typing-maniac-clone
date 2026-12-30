# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
