import { expect, test, type Page } from '@playwright/test';

// The game renders to a single Phaser canvas (625x510 logical size, scaled to fit).
// Coordinates below are in logical canvas pixels and converted to client pixels.

const STAGE_WIDTH = 625;
const STAGE_HEIGHT = 510;
const PLAY_BUTTON = { x: 320, y: 258 };
const SEEDED_URL = '/?seed=1';

async function canvasPoint(
  page: Page,
  logicalX: number,
  logicalY: number
): Promise<{ x: number; y: number }> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) {
    throw new Error('Canvas not found');
  }
  return {
    x: box.x + (logicalX / STAGE_WIDTH) * box.width,
    y: box.y + (logicalY / STAGE_HEIGHT) * box.height,
  };
}

async function openMenu(page: Page): Promise<void> {
  await page.goto(SEEDED_URL);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(1200);
}

async function startGame(page: Page): Promise<void> {
  const point = await canvasPoint(page, PLAY_BUTTON.x, PLAY_BUTTON.y);
  await page.mouse.click(point.x, point.y);
  // Countdown takes 3.1s; first seeded word (RUSH) spawns 0.91s after that.
  await page.waitForTimeout(4600);
}

test.describe('Typing Maniac original recreation', () => {
  test('menu loads', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await page.screenshot({ path: 'tests/screenshots/menu.png' });

    expect(errors).toEqual([]);
  });

  test('starts the game and accepts a typed word', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openMenu(page);
    await startGame(page);
    await page.screenshot({ path: 'tests/screenshots/gameplay.png' });

    await page.keyboard.type('rush', { delay: 30 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'tests/screenshots/scored.png' });

    expect(errors).toEqual([]);
  });

  test('countdown is visible immediately after clicking play', async ({ page }) => {
    await openMenu(page);
    const point = await canvasPoint(page, PLAY_BUTTON.x, PLAY_BUTTON.y);
    await page.mouse.click(point.x, point.y);
    await page.waitForTimeout(900);
    await page.screenshot({ path: 'tests/screenshots/countdown.png' });
    await expect(page.locator('canvas')).toBeVisible();
  });
});
