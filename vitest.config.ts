import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'src/game/audio/audioSettings.ts',
        'src/game/config/**/*.ts',
        'src/game/core/dictionary.ts',
        'src/game/core/displaySettings.ts',
        'src/game/core/events.ts',
        'src/game/core/records.ts',
        'src/game/core/rng.ts',
        'src/game/core/stateMachine.ts',
        'src/game/core/stats.ts',
        'src/game/gameplay/bookStack.ts',
        'src/game/gameplay/geometry.ts',
        'src/game/gameplay/powerRules.ts',
        'src/game/gameplay/wordMotion.ts',
        'src/game/scoring/**/*.ts',
        'src/game/words/**/*.ts',
      ],
      thresholds: {
        lines: 80,
        branches: 80,
        functions: 80,
        statements: 80,
      },
    },
  },
});
