import { expect, type Page, test } from '@playwright/test';

// The game renders to a single Phaser canvas (625x510 logical size, scaled to fit).
// Coordinates below are in logical canvas pixels and converted to client pixels.
// A screen-reader status mirror (`#game-status`) exposes phase, score, level,
// streak, books, and active word count for reliable assertions.

const STAGE_WIDTH = 625;
const STAGE_HEIGHT = 510;
const PLAY_BUTTON = { x: 320, y: 258 };
const CONTROLS = {
  settings: { x: 470, y: 24 },
  pause: { x: 470, y: 24 },
  music: { x: 534, y: 24 },
  effects: { x: 566, y: 24 },
  abort: { x: 598, y: 24 },
} as const;
const PAUSE_BUTTONS = {
  resume: { x: 312, y: 197 },
  restart: { x: 312, y: 241 },
  settings: { x: 312, y: 283 },
  help: { x: 312, y: 325 },
  quit: { x: 312, y: 367 },
} as const;
const SETTINGS_UI = {
  musicHalf: { x: 312, y: 173 },
  effectsQuarter: { x: 230, y: 231 },
  reducedMotion: { x: 446, y: 283 },
  highContrast: { x: 446, y: 337 },
  close: { x: 312, y: 413 },
} as const;
const MENU_HELP_BUTTON = { x: 312, y: 390 };
const SEEDED_URL = '/?seed=1&debugFast=1';
const REAL_TIMING_URL = '/?seed=1';

const WORDS_TO_CLEAR_LEVEL_1 = 8;

function status(page: Page) {
  return page.locator('#game-status');
}

async function clickCanvas(page: Page, logicalX: number, logicalY: number): Promise<void> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) {
    throw new Error('Canvas not found');
  }
  await page.mouse.click(
    box.x + (logicalX / STAGE_WIDTH) * box.width,
    box.y + (logicalY / STAGE_HEIGHT) * box.height,
  );
}

async function openMenu(page: Page, url = SEEDED_URL): Promise<void> {
  await page.goto(url);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15000 });
  await expect(status(page)).toHaveAttribute('data-phase', 'menu', { timeout: 15000 });
}

async function startPlaying(page: Page): Promise<void> {
  await clickCanvas(page, PLAY_BUTTON.x, PLAY_BUTTON.y);
  await expect(status(page)).toHaveAttribute('data-phase', 'playing', { timeout: 10000 });
}

async function typeWord(page: Page, word: string): Promise<void> {
  await page.keyboard.type(word.toLowerCase(), { delay: 12 });
  await page.keyboard.press('Enter');
}

async function waitForActiveWord(page: Page): Promise<string> {
  const readWords = async (): Promise<string[]> =>
    ((await status(page).getAttribute('data-active-word-list')) ?? '').split(' ').filter(Boolean);
  await expect.poll(async () => (await readWords()).length, { timeout: 8000 }).toBeGreaterThan(0);
  const word = (await readWords())[0];
  if (!word) {
    throw new Error('Expected an active word in #game-status data-active-word-list');
  }
  return word;
}

async function expectActiveWordAndType(page: Page, word: string, streak: number): Promise<void> {
  await waitForActiveWord(page);
  await typeWord(page, word);
  await expect(status(page)).toHaveAttribute('data-streak', String(streak));
}

test.describe('Typewright clean-room recreation', () => {
  test('menu loads with accessible instructions and status', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Typewright game');
    await expect(page.locator('canvas')).toHaveAttribute('role', 'application');
    await page.screenshot({ path: 'tests/screenshots/menu.png' });

    expect(errors).toEqual([]);
  });

  test('first Play click shows loading card while gameplay assets load', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/assets/classic/sprites/sheets/**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 350));
      await route.continue();
    });

    await openMenu(page);
    await clickCanvas(page, PLAY_BUTTON.x, PLAY_BUTTON.y);
    await expect(status(page)).toHaveAttribute('data-phase', 'loading');
    await page.screenshot({ path: 'tests/screenshots/loading.png' });
    await expect(status(page)).toHaveAttribute('data-phase', /^(countdown|playing)$/, {
      timeout: 10000,
    });

    expect(errors).toEqual([]);
  });

  test('countdown starts then transitions into gameplay (real timing)', async ({ page }) => {
    await openMenu(page, REAL_TIMING_URL);
    await clickCanvas(page, PLAY_BUTTON.x, PLAY_BUTTON.y);
    await expect(status(page)).toHaveAttribute('data-phase', 'countdown');
    await page.screenshot({ path: 'tests/screenshots/countdown.png' });
    await expect(status(page)).toHaveAttribute('data-phase', 'playing', { timeout: 10000 });
  });

  test('typing a word updates score and streak', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startPlaying(page);
    await waitForActiveWord(page);
    await page.screenshot({ path: 'tests/screenshots/gameplay.png' });

    await typeWord(page, await waitForActiveWord(page));
    await expect
      .poll(async () => Number(await status(page).getAttribute('data-score')))
      .toBeGreaterThan(0);
    await expect(status(page)).toHaveAttribute('data-streak', '1');
    await page.screenshot({ path: 'tests/screenshots/scored.png' });

    expect(errors).toEqual([]);
  });

  test('completes level 1, continues, and reaches the 10 IN A ROW streak', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startPlaying(page);

    for (let index = 0; index < WORDS_TO_CLEAR_LEVEL_1; index += 1) {
      await typeWord(page, await waitForActiveWord(page));
      await expect(status(page)).toHaveAttribute('data-streak', String(index + 1));
    }

    await expect(status(page)).toHaveAttribute('data-phase', 'levelComplete');
    await expect(status(page)).toHaveAttribute('data-level', '1');
    const levelOneScore = await status(page).getAttribute('data-score');
    expect(Number(levelOneScore)).toBeGreaterThan(0);

    // Enter during the summary animation skips it; a second Enter continues.
    await expect(status(page)).toHaveAttribute('data-level-complete-ready', 'false');
    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveAttribute('data-level-complete-ready', 'true');
    await expect(status(page)).toHaveAttribute('data-phase', 'levelComplete');
    await page.screenshot({ path: 'tests/screenshots/level-complete.png' });

    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveAttribute('data-phase', 'playing');
    await expect(status(page)).toHaveAttribute('data-level', '2');
    const levelTwoStartScore = Number(await status(page).getAttribute('data-score'));
    expect(levelTwoStartScore).toBeGreaterThan(Number(levelOneScore));

    await expectActiveWordAndType(page, await waitForActiveWord(page), 9);
    await expect
      .poll(async () => Number(await status(page).getAttribute('data-score')))
      .toBeGreaterThan(levelTwoStartScore);
    // The next word's RNG state depends on whether it spawned before the
    // previous word was typed (original rules draw wordsToLevelUp per correct
    // word), so type whichever word is actually active.
    await typeWord(page, await waitForActiveWord(page));
    await expect(status(page)).toHaveAttribute('data-streak', '10');
    await expect(status(page)).toHaveAttribute('data-streak-state', '10 IN A ROW');
    await expect
      .poll(async () => Number(await status(page).getAttribute('data-score')))
      .toBeGreaterThan(levelTwoStartScore);

    expect(errors).toEqual([]);
  });

  test('powers work from books: ICE freezes, FIRE burns, SLOW slows, WIND resets', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page, '/?seed=1&debugFast=1&debugBooks=fire,ice,slow,wind');
    await startPlaying(page);
    await expect(status(page)).toHaveAttribute('data-books', '4');
    await expect(status(page)).toHaveAttribute('data-active-words', '1', { timeout: 8000 });

    await typeWord(page, 'ice');
    await expect(status(page)).toHaveAttribute('data-books', '3');
    await expect(status(page)).toHaveAttribute('data-frozen', 'true');
    await page.screenshot({ path: 'tests/screenshots/freeze.png' });

    await typeWord(page, 'fire');
    await expect(status(page)).toHaveAttribute('data-books', '2');
    await expect(status(page)).toHaveAttribute('data-frozen', 'false');
    await expect(status(page)).toHaveAttribute('data-active-words', '0');

    await typeWord(page, 'slow');
    await expect(status(page)).toHaveAttribute('data-books', '1');
    await expect(status(page)).toHaveAttribute('data-slowed', 'true');

    await typeWord(page, 'wind');
    await expect(status(page)).toHaveAttribute('data-books', '0');

    expect(errors).toEqual([]);
  });

  test('chrome controls toggle audio, persist settings, and abort returns to menu', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const audioSettings = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('typewright:audio:v1') ?? 'null'));

    await openMenu(page);
    await clickCanvas(page, CONTROLS.music.x, CONTROLS.music.y);
    await clickCanvas(page, CONTROLS.effects.x, CONTROLS.effects.y);
    await expect.poll(audioSettings).toMatchObject({ music: false, effects: false });

    await startPlaying(page);
    await clickCanvas(page, CONTROLS.music.x, CONTROLS.music.y);
    await clickCanvas(page, CONTROLS.effects.x, CONTROLS.effects.y);
    await expect.poll(audioSettings).toMatchObject({ music: true, effects: true });
    await clickCanvas(page, CONTROLS.abort.x, CONTROLS.abort.y);
    await expect(status(page)).toHaveAttribute('data-phase', 'menu', { timeout: 5000 });

    expect(errors).toEqual([]);
  });

  test('menu help overlay opens from button and F1, closes with Escape/Enter', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await clickCanvas(page, MENU_HELP_BUTTON.x, MENU_HELP_BUTTON.y);
    await expect(status(page)).toHaveAttribute('data-overlay', 'help');
    await page.screenshot({ path: 'tests/screenshots/help.png' });

    await page.keyboard.press('Escape');
    await expect.poll(() => status(page).getAttribute('data-overlay')).toBeNull();
    await expect(status(page)).toHaveAttribute('data-phase', 'menu');

    await page.keyboard.press('F1');
    await expect(status(page)).toHaveAttribute('data-overlay', 'help');
    await page.keyboard.press('Enter');
    await expect.poll(() => status(page).getAttribute('data-overlay')).toBeNull();
    await expect(status(page)).toHaveAttribute('data-phase', 'menu');

    expect(errors).toEqual([]);
  });

  test('settings panel adjusts volumes/accessibility and persists', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const audioSettings = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('typewright:audio:v1') ?? 'null'));
    const displaySettings = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('typewright:display:v1') ?? 'null'));

    await openMenu(page);
    await clickCanvas(page, CONTROLS.settings.x, CONTROLS.settings.y);
    await expect(status(page)).toHaveAttribute('data-overlay', 'settings');

    await clickCanvas(page, SETTINGS_UI.musicHalf.x, SETTINGS_UI.musicHalf.y);
    await clickCanvas(page, SETTINGS_UI.effectsQuarter.x, SETTINGS_UI.effectsQuarter.y);
    await clickCanvas(page, SETTINGS_UI.highContrast.x, SETTINGS_UI.highContrast.y);
    await clickCanvas(page, SETTINGS_UI.reducedMotion.x, SETTINGS_UI.reducedMotion.y);
    await expect.poll(audioSettings).toEqual({
      music: true,
      effects: true,
      musicVolume: 0.5,
      effectsVolume: 0.25,
    });
    await expect.poll(displaySettings).toEqual({ reducedMotion: true, highContrast: true });
    await page.screenshot({ path: 'tests/screenshots/settings.png' });

    await clickCanvas(page, SETTINGS_UI.close.x, SETTINGS_UI.close.y);
    await expect.poll(() => status(page).getAttribute('data-overlay')).toBeNull();
    await expect(status(page)).toHaveAttribute('data-phase', 'menu');

    expect(errors).toEqual([]);
  });

  test('manual pause supports settings/help overlays, restart, quit, and resume', async ({
    page,
  }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startPlaying(page);
    await expect(status(page)).toHaveAttribute('data-active-words', '1', { timeout: 8000 });

    await clickCanvas(page, CONTROLS.pause.x, CONTROLS.pause.y);
    await expect(status(page)).toHaveAttribute('data-phase', 'paused');
    await page.screenshot({ path: 'tests/screenshots/paused.png' });

    await clickCanvas(page, PAUSE_BUTTONS.settings.x, PAUSE_BUTTONS.settings.y);
    await expect(status(page)).toHaveAttribute('data-overlay', 'settings');
    await clickCanvas(page, SETTINGS_UI.highContrast.x, SETTINGS_UI.highContrast.y);
    await clickCanvas(page, SETTINGS_UI.close.x, SETTINGS_UI.close.y);
    await expect.poll(() => status(page).getAttribute('data-overlay')).toBeNull();
    await expect(status(page)).toHaveAttribute('data-phase', 'paused');

    await clickCanvas(page, PAUSE_BUTTONS.help.x, PAUSE_BUTTONS.help.y);
    await expect(status(page)).toHaveAttribute('data-overlay', 'help');
    await page.keyboard.press('Escape');
    await expect.poll(() => status(page).getAttribute('data-overlay')).toBeNull();
    await expect(status(page)).toHaveAttribute('data-phase', 'paused');

    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveAttribute('data-phase', 'playing');

    await typeWord(page, await waitForActiveWord(page));
    await expect
      .poll(async () => Number(await status(page).getAttribute('data-score')))
      .toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await expect(status(page)).toHaveAttribute('data-phase', 'paused');
    await clickCanvas(page, PAUSE_BUTTONS.restart.x, PAUSE_BUTTONS.restart.y);
    await expect(status(page)).toHaveAttribute('data-phase', 'playing', { timeout: 10000 });
    await expect(status(page)).toHaveAttribute('data-score', '0');
    await expect(status(page)).toHaveAttribute('data-level', '1');

    await page.keyboard.press('Escape');
    await expect(status(page)).toHaveAttribute('data-phase', 'paused');
    await clickCanvas(page, PAUSE_BUTTONS.quit.x, PAUSE_BUTTONS.quit.y);
    await expect(status(page)).toHaveAttribute('data-phase', 'menu', { timeout: 5000 });

    expect(errors).toEqual([]);
  });

  test('auto-pauses on window blur and resumes with Enter', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startPlaying(page);
    await expect(status(page)).toHaveAttribute('data-active-words', '1', { timeout: 8000 });

    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(status(page)).toHaveAttribute('data-phase', 'paused');
    await page.screenshot({ path: 'tests/screenshots/paused.png' });

    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveAttribute('data-phase', 'playing');
    await expect(status(page)).toHaveAttribute('data-active-words', '1');

    expect(errors).toEqual([]);
  });

  test('game over saves best score and returns to menu with Enter', async ({ page }) => {
    test.setTimeout(45000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startPlaying(page);
    await typeWord(page, await waitForActiveWord(page));
    await expect(status(page)).toHaveAttribute('data-streak', '1');
    const scored = Number(await status(page).getAttribute('data-score'));
    expect(scored).toBeGreaterThan(0);

    await expect(status(page)).toHaveAttribute('data-phase', 'gameOver', { timeout: 25000 });
    await expect(status(page)).toHaveAttribute('data-score', String(scored));
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('typewright:records:v1') ?? 'null'),
    );
    expect(saved).toEqual({ bestScore: scored, bestLevel: 1 });
    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('typewright:stats:v1') ?? 'null'),
    );
    expect(stats).toEqual({
      gamesPlayed: 1,
      totalWords: 1,
      bestStreak: 1,
      bestAccuracy: 100,
      totalScore: scored,
    });
    await page.screenshot({ path: 'tests/screenshots/game-over.png' });

    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveAttribute('data-phase', 'menu', { timeout: 5000 });
    await page.screenshot({ path: 'tests/screenshots/menu-best.png' });

    expect(errors).toEqual([]);
  });

  test('R retries directly from the game-over screen', async ({ page }) => {
    test.setTimeout(45000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startPlaying(page);
    await expect(status(page)).toHaveAttribute('data-phase', 'gameOver', { timeout: 25000 });
    await page.keyboard.press('r');
    await expect(status(page)).toHaveAttribute('data-phase', 'playing', { timeout: 10000 });
    await expect(status(page)).toHaveAttribute('data-score', '0');
    await expect(status(page)).toHaveAttribute('data-level', '1');

    expect(errors).toEqual([]);
  });
});
