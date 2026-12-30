import { describe, expect, it } from 'vitest';

import { freezeWindow, slowWindow } from '../../src/game/gameplay/powerRules';

describe('power windows', () => {
  it('freezes for 8s with a warning at 70% elapsed (5.6s)', () => {
    expect(freezeWindow()).toEqual({ warningDelayMs: 5600, endDelayMs: 8000 });
  });

  it('slows for 12s with a warning at 70% elapsed (8.4s)', () => {
    expect(slowWindow()).toEqual({ warningDelayMs: 8400, endDelayMs: 12000 });
  });
});
