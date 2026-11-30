import { expect, type Page } from '@playwright/test';

/**
 * Marks hand placement and lessons 1.1 to 1.7 as passed in the saved profile, reloads, and
 * opens the player again. Playing seven lessons by hand would only slow the game tests down.
 */
export async function passLessonsAndReopen(page: Page, name: string): Promise<void> {
  await page.evaluate(() => {
    const key = Object.keys(window.localStorage).find((k) => k.startsWith('tfg:v1:profile:'));
    const profile = JSON.parse(window.localStorage.getItem(key ?? '') ?? '{}');
    const done = {
      attempts: 1,
      passed: true,
      bestStars: 1,
      bestScore: 100,
      bestAccuracy: 1,
      bestWpm: 10,
    };
    for (const id of ['L0', 'L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6', 'L1.7']) {
      profile.progress.units[id] = { ...done };
    }
    profile.progress.lesson0Done = true;
    window.localStorage.setItem(key ?? '', JSON.stringify(profile));
  });
  await page.reload();
  await page.getByRole('button', { name: `Play as ${name}` }).click();
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible();
}
