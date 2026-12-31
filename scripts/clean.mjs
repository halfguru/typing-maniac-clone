import { rmSync } from 'node:fs';

for (const directory of ['dist', 'coverage', 'playwright-report', 'test-results']) {
  rmSync(directory, { recursive: true, force: true });
}
