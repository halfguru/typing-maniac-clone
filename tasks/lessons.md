# Lessons Learned

# Sessions

- 2025-02-26: Timer/Tween Cleanup
- 2025-02-26: State Transitions
- 2025-02-26: Phaser Graphics positioning
- 2025-02-26: UI animation priority

## Timer/Tween Cleanup

- Always track timers and tweens in instance variables for cleanup
- When destroying overlays with animations, destroy all timers first
- Use arrays to track multiple timers (e.g., `levelCompleteTimers: Phaser.Time.TimerEvent[]`)
- Store timer references when creating delayed animations (not just `this.levelCompleteTimer`)
- Clean up all stored timers on `hideOverlays()`:
- Example:

```typescript
this.levelCompleteTimers = [];
this.time.delayedCall(500, () => { ... });
```

## State Transitions

- Reset all relevant state when transitioning between game states (level complete -> playing)
- Include: `spawnTimer`, `activePower`, `powerTimer`, `slowFactor`, `combo`, frozen indicators
- Always check current state before transitioning to prevent double-triggering
- example

```typescript
continueAfterLevelComplete() {
  if (this.gameState !== 'levelComplete') return;
  // ... reset all state
}
```

## Phaser Graphics Positioning

- `Graphics.fillRoundedRect` draws at absolute coordinates, not relative to Graphics position
- When moving Graphics objects, either redraw at new position OR track position with centered drawing
- For animated containers (like power word backgrounds), redraw each frame
- Alternative: use Container with child elements,- When using `setPosition`, remember that `fillRoundedRect` draws at the provided coordinates, so the original drawing remains visible

## UI Animation Priority

- When highlighting target words, check frozen state FIRST: then target state, then matched letters
- Priority: matched letters > target word > frozen > default
- Stat animations should have proper cleanup before starting new ones
- Kill tweens and destroy timers before recreating overlays
- Reset internal state variables when instant-reset is needed

## Phaser 4 High-DPI Rendering

- Phaser 4 removed the v3 `resolution` config setting; FIT with a larger backing canvas is the supported way to get crisp rendering
- Keep logical 625×510 coordinates by setting game size to `width * renderScale` / `height * renderScale`, then `camera.setZoom(renderScale)` and `camera.centerOn(STAGE.width / 2, STAGE.height / 2)`
- 2D vector/SVG backgrounds loaded at `1250×1020` must use `setDisplaySize(625, 510)` in logical world coordinates so they map 1:1 to backing pixels after the camera zoom
- E2E logical-coordinate clicks map through the canvas box, so CSS FIT scaling + camera zoom keep the same click helper working
- Phaser `Text` objects rasterize to a texture at resolution 1 by default (even with camera zoom), so small text looks soft under a 2× camera; use `hdTextStyle()` in `theme.ts` to set `resolution: STAGE.renderScale` on every text style
- Avoid covering baked bitmap text with rectangles (e.g. original percentage arrows); draw clean vector badges instead
- Phaser `Scale.FIT` + `autoCenter: CENTER_BOTH` already centers the canvas via margins; do not also use flexbox centering on `#game-container` or the canvas shifts off-center (double-centering)
- Falling words must render below an opaque frame band (depth > words) so they emerge from behind the border like the original, not draw over the top edge
