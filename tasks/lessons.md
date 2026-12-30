# Lessons Learned

## Phaser 4 Rendering

- Phaser 4 has no `resolution` config. Draw on a larger backing canvas (`width * STAGE.renderScale`) and zoom the camera 2× centered on the logical stage; browser `FIT` downscales it crisply.
- Phaser `Text` textures rasterize at resolution 1 by default even under camera zoom — wrap text styles in `hdTextStyle()` (`theme.ts`) so small text stays crisp.
- `Scale.FIT` + `autoCenter: CENTER_BOTH` already centers the canvas with margins. Do not also flex-center `#game-container` (causes a double offset).
- 2D SVG/vector backgrounds loaded at 2× size must use `setDisplaySize(625, 510)` in logical world coordinates so they map 1:1 after camera zoom.
- Draw an opaque frame band above gameplay content (depth > words) so falling words emerge from behind the border instead of drawing over the stage edge.

## UI / Animation Conventions

- Never cover baked bitmap text with rectangles; redraw clean vector UI instead (e.g. percentage badges, keycaps).
- Give Text objects explicit variant styling rather than tinting/stretching at runtime; use containers for composite UI (cards, prompts, panels).
- Track all timers/tweens and stop/remove them when overlays are skipped or destroyed (`LevelCompleteOverlay`, `GameOverOverlay`, `PauseOverlay`).
- When an animation drives state (level-complete skip, game-over panel delay), expose readiness via `#game-status` (`data-level-complete-ready`) and keep Enter/Space handling explicit.
- Pause gameplay by pausing `scene.time`, `scene.tweens`, and `scene.sound` plus a `paused` game state; resume by reversing all three and destroying the overlay.

## Architecture

- Keep pure game logic out of Phaser classes so it can be unit-tested: `WordMotion` (movement/slow/freeze/error speed-up), `computeWordScore`, `bookStack`, `powerRules`, `levelSummary`, `streak`, `records`.
- Phaser views/controllers (`CharacterView`, `GameAudio`, HUD/overlays) own presentation and timers; `GameScene` should orchestrate game flow, not implement every subsystem.
- Preserve RNG call order for `?seed=1` determinism; add pure tests instead of fixed sleeps.
- `public/assets/original/` is curated output - prune unused groups via `scripts/curate-original-assets.mjs`, never hand-edit generated manifests. Sprite frames are packed by `scripts/pack-original-sprites.py` (needs Python 3 + Pillow) into 2x Lanczos-upsampled, 256-colour palette sheets capped at 4096px (splitting oversized groups into numbered parts); always pass sheet key + frame index to Phaser and set `.setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)` (0.5), otherwise sprites render at double size.
- `?debugFast=1` must only clamp already-computed RNG delays (never skip RNG calls) so `?seed=1` word sequence stays deterministic. Keep spawn caps >=900ms and descent caps >=3s: tighter values pile up or expire words during e2e polling and break deterministic typing assertions; tests should poll `data-active-words > 0`.
- Playwright config reuses an existing preview server; kill stale preview processes before rerunning e2e if a build change is not picked up.
- In a typing game, never bind a letter key as a global gameplay shortcut: binding `P` to pause broke typing words like `PITS`. Use `Esc` plus a chrome button for pause; letters stay reserved for input even when paused overlays exist.
- Clickable Phaser sliders need pointer world coordinates via `cameras.main.getWorldPoint(pointer.x, pointer.y)` because the camera is zoomed 2x; pair pointermove with pointerup/pointercancel cleanup and remove scene input listeners in `destroy()`.
- Reduced-motion/high-contrast settings should refresh live objects (`Hud`, `BookTag`, `FallingWord`) and be honored by overlays (`LevelCompleteOverlay.skip()`, `GameOverOverlay` no-bounce, `PressEnterPrompt` no pulse).
