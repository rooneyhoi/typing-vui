/**
 * AC-M2.5: frame rate of the rain game, measured in real time on Chromium.
 *
 * This is an indication, not a measurement on a real Chromebook: headless Chromium draws on the
 * CPU of whatever machine runs the test. The second run throttles the CPU 4 times through the
 * DevTools protocol, like the throttling in the DevTools Performance tab.
 */
import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { passLessonsAndReopen } from './game-helpers';
import { DIST, createProfile, expectClean, open } from './helpers';

test.beforeAll(() => {
  if (!existsSync(DIST)) throw new Error('dist/index.html not found. Run "npm run build" first.');
});

const MEASURE_MS = 4000;

/** Counts animation frames for MEASURE_MS and returns frames per second. */
async function measureFps(page: Page): Promise<number> {
  return page.evaluate(
    (ms) =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = (): void => {
          frames += 1;
          if (performance.now() - start < ms) requestAnimationFrame(tick);
          else resolve((frames * 1000) / (performance.now() - start));
        };
        requestAnimationFrame(tick);
      }),
    MEASURE_MS,
  );
}

async function startRealTimeRun(page: Page): Promise<void> {
  await page.locator('li[data-unit="G1.2"] button').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.game-area')).toHaveAttribute('data-phase', 'playing', {
    timeout: 8000,
  });
  // Let a few drops appear so the frames being measured have something to draw.
  await expect(page.locator('.game-area')).not.toHaveAttribute('data-drops', '', { timeout: 6000 });
}

test('AC-M2.5: at least 55 FPS normally and 30 FPS with the CPU throttled 4x', async ({
  page,
}, testInfo) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await passLessonsAndReopen(page, 'Swift Owl');
  await startRealTimeRun(page);

  const normal = await measureFps(page);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const throttled = await measureFps(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  testInfo.annotations.push({
    type: 'fps',
    description: `normal ${normal.toFixed(1)}, CPU throttled 4x ${throttled.toFixed(1)}`,
  });
  console.log(`FPS normal ${normal.toFixed(1)}, throttled 4x ${throttled.toFixed(1)}`);
  expect(normal).toBeGreaterThanOrEqual(55);
  expect(throttled).toBeGreaterThanOrEqual(30);
  expectClean(w);
});
