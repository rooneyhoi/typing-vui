/**
 * Milestone M2 acceptance tests for the rain game, run against dist/index.html through file://.
 * Every test fails on console errors, JS dialogs, or any network request.
 *
 * Time is controlled with Playwright's fake clock: the game only moves when a test calls
 * `page.clock.runFor`, so a 70 second level plays in a couple of seconds and never flakes.
 * The letters on the drops are painted on a canvas, so the play area mirrors them in
 * `data-drops` (see updateTestHooks in src/app/screens/game.ts).
 */
import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { passLessonsAndReopen } from './game-helpers';
import { DIST, createProfile, expectClean, open } from './helpers';

// Levels last two to three minutes of game time and a perfect run types every drop through the
// browser, so a test can take a while even with the clock under control.
test.describe.configure({ timeout: 150_000 });

test.beforeAll(() => {
  if (!existsSync(DIST)) throw new Error('dist/index.html not found. Run "npm run build" first.');
});

const NAME = 'Swift Owl';
const START = new Date('2026-12-10T10:00:00Z');

const area = (page: Page) => page.locator('.game-area');
/** The engine phase, or 'summary' once the play area has been replaced by the summary screen. */
async function phaseOf(page: Page): Promise<string | null> {
  if ((await area(page).count()) === 0) return 'summary';
  return area(page).getAttribute('data-phase', { timeout: 2000 });
}

/** Creates a player who has already passed hand placement and lessons 1.1 to 1.7. */
async function playerWithGamesOpen(page: Page): Promise<ReturnType<typeof open>> {
  await page.clock.install({ time: START });
  const w = await open(page);
  await createProfile(page, NAME);
  await passLessonsAndReopen(page, NAME);
  // From here on time only moves when a test calls page.clock.runFor.
  await page.clock.pauseAt(new Date(START.getTime() + 3_600_000));
  return w;
}

async function openIntro(page: Page, id = 'G1.1', name = 'Rain: four keys'): Promise<void> {
  await page.locator('li[data-unit="' + id + '"] button').click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

/** Intro, Enter, and the 3-2-1, until the first drops can fall. */
async function startPlaying(page: Page, id = 'G1.1', name = 'Rain: four keys'): Promise<void> {
  await openIntro(page, id, name);
  await page.keyboard.press('Enter');
  await expect(area(page)).toHaveAttribute('data-phase', 'countdown');
  await page.clock.runFor(3100);
  await expect(area(page)).toHaveAttribute('data-phase', 'playing');
}

/** Types every letter that is falling right now (the screen shows them in `data-drops`). */
async function typeFallingDrops(page: Page): Promise<void> {
  const drops = (await area(page).getAttribute('data-drops')) ?? '';
  for (const text of drops.split(',').filter(Boolean)) await page.keyboard.type(text);
}

/** Plays like a perfect player until the level ends, then lets the summary appear. */
async function playPerfectly(page: Page): Promise<void> {
  for (let i = 0; i < 2000; i++) {
    await page.clock.runFor(250);
    const phase = await phaseOf(page);
    if (phase === 'won' || phase === 'flooded' || phase === 'summary') break;
    await typeFallingDrops(page);
  }
  await page.clock.runFor(1000); // the pause before the summary
}

/** Types nothing until the house floods, then lets the summary appear. */
async function letItFlood(page: Page, shot?: (name: string) => Promise<void>): Promise<void> {
  let shownWater = false;
  let phase: string | null = null;
  for (let i = 0; i < 1200; i++) {
    await page.clock.runFor(250);
    phase = await phaseOf(page);
    if (phase === 'flooded' || phase === 'summary') break;
    if (!shownWater && shot) {
      const water = Number.parseInt(
        (await page.locator('.hud-water strong').textContent()) ?? '0',
        10,
      );
      if (water >= 50) {
        shownWater = true;
        await shot('game-water-high');
      }
    }
  }
  expect(['flooded', 'summary']).toContain(phase);
  if (phase === 'flooded') await shot?.('game-flooding');
  await page.clock.runFor(1000); // the pause before the summary
}

interface Saved {
  settings: { assist: boolean };
  progress: { units: Record<string, { passed: boolean; attempts: number; bestStars: number }> };
  sessions: { unitId: string; mode: string; result: string; stars: number; maxWater: number }[];
  records: { top: { unitId: string; score: number }[]; perUnit: Record<string, { score: number }> };
  totals: { sessions: number; points: number };
}

async function savedProfile(page: Page): Promise<Saved> {
  return page.evaluate(() => {
    const key = Object.keys(window.localStorage).find((k) => k.startsWith('tfg:v1:profile:'));
    return JSON.parse(window.localStorage.getItem(key ?? '') ?? '{}');
  });
}

const hudItem = (page: Page, label: string) => page.locator('.hud-item', { hasText: label });

test('AC-M2.2: G1.1 plays from the map to the summary and straight into another run', async ({
  page,
}, testInfo) => {
  const w = await playerWithGamesOpen(page);
  await expect(page.locator('li[data-unit="G1.1"]')).toHaveAttribute('data-state', 'open');
  await expect(page.locator('li[data-unit="G1.3"]')).toContainText('Fire: short words');
  await expect(page.locator('li[data-unit="B1"]')).toContainText('Pass ');

  await openIntro(page);
  for (const key of ['F', 'J', 'D', 'K']) {
    await expect(
      page.locator('.intro-keys .key-chip', { hasText: new RegExp(`^${key}$`) }),
    ).toBeVisible();
  }
  await expect(page.getByLabel('Easier mode: the drops fall more slowly')).not.toBeChecked();
  await page.screenshot({ path: testInfo.outputPath('game-intro.png') });

  await page.keyboard.press('Enter');
  await expect(area(page)).toHaveAttribute('data-phase', 'countdown');
  await page.clock.runFor(3100);
  await expect(area(page)).toHaveAttribute('data-phase', 'playing');
  await page.clock.runFor(4000);
  await expect.poll(async () => (await area(page).getAttribute('data-drops')) ?? '').not.toBe('');
  await page.screenshot({ path: testInfo.outputPath('game-playing.png') });

  await playPerfectly(page);
  await expect(page.getByRole('heading', { name: 'The house is safe!' })).toBeVisible();
  await expect(page.getByRole('img', { name: '3 of 3 stars' })).toBeVisible();
  await expect(page.getByText('New record!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('game-won.png') });

  const saved = await savedProfile(page);
  expect(saved.progress.units['G1.1']).toMatchObject({ passed: true, bestStars: 3, attempts: 1 });
  const session = saved.sessions[saved.sessions.length - 1];
  expect(session).toMatchObject({
    unitId: 'G1.1',
    mode: 'game',
    result: 'passed',
    stars: 3,
    maxWater: 0,
  });
  expect(saved.records.perUnit['G1.1']?.score).toBeGreaterThan(0);
  expect(saved.records.top.some((t) => t.unitId === 'G1.1')).toBe(true);

  // Enter plays again at once (after the short guard against a leftover key from the game).
  await page.clock.runFor(700);
  await page.keyboard.press('Enter');
  await expect(area(page)).toHaveAttribute('data-phase', 'countdown');
  expectClean(w);
});

test('AC-M2.6 and M2.7: a flooded house gets a kind summary, keys to practise, and an easier mode offer after two floods', async ({
  page,
}, testInfo) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);

  // M2.7: keys before the first drop appears are ignored: no mistake, no penalty.
  await page.keyboard.type('asd');
  await expect(hudItem(page, 'Accuracy')).toContainText('100%');
  await expect(hudItem(page, 'Score')).toContainText('0');

  await letItFlood(page, async (name) => {
    await page.screenshot({ path: testInfo.outputPath(name + '.png') });
  });
  await expect(page.getByRole('heading', { name: 'Splash! The house got wet.' })).toBeVisible();
  await expect(page.getByText(/But you kept the house safe for/)).toBeVisible();
  await expect(page.getByText('Keys to practise')).toBeVisible();
  await expect(page.locator('.result-keys .key-chip').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeFocused();
  await expect(page.getByText('Want to try easier mode?')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('game-flooded.png') });

  let saved = await savedProfile(page);
  expect(saved.sessions[saved.sessions.length - 1]).toMatchObject({
    result: 'flooded',
    stars: 0,
    maxWater: 100,
  });
  expect(saved.progress.units['G1.1']).toMatchObject({ passed: false, attempts: 1 });
  expect(saved.records.top).toHaveLength(0);

  // Enter plays again; flood a second time in a row.
  await page.clock.runFor(700);
  await page.keyboard.press('Enter');
  await expect(area(page)).toHaveAttribute('data-phase', 'countdown');
  await page.clock.runFor(3100);
  await letItFlood(page);
  await expect(page.getByText(/Want to try easier mode\?/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('game-assist-offer.png') });

  await page.getByRole('button', { name: 'Turn on easier mode' }).click();
  await expect(page.getByText(/Easier mode is on/)).toBeVisible();
  saved = await savedProfile(page);
  expect(saved.settings.assist).toBe(true);
  expect(saved.progress.units['G1.1']).toMatchObject({ attempts: 2 });
  expectClean(w);
});

test('AC-M2.4: Esc or a lost window pauses; Continue counts 3-2-1; paused time does not count', async ({
  page,
}) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  await page.clock.runFor(3000);
  const before = await area(page).getAttribute('data-active');
  const dropsBefore = await area(page).getAttribute('data-drops');
  expect(Number(before)).toBeGreaterThan(20);

  await page.keyboard.press('Escape');
  const dialog = page.getByRole('dialog', { name: 'Paused' });
  await expect(dialog).toBeVisible();
  await page.clock.runFor(8000);
  expect(await area(page).getAttribute('data-active')).toBe(before);
  expect(await area(page).getAttribute('data-drops')).toBe(dropsBefore);
  // Keys do nothing while paused.
  await page.keyboard.type('fjdk');
  expect(await area(page).getAttribute('data-drops')).toBe(dropsBefore);

  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(dialog).toHaveCount(0);
  await page.clock.runFor(100);
  await expect(area(page)).toHaveAttribute('data-phase', 'countdown');
  await page.clock.runFor(3100);
  await expect(area(page)).toHaveAttribute('data-phase', 'playing');
  await page.clock.runFor(1000);
  const after = Number(await area(page).getAttribute('data-active'));
  // Only about 1.1 s of real play since the pause (11 tenths), not the 8 s or the countdown.
  expect(after - Number(before)).toBeLessThan(16);
  expect(after - Number(before)).toBeGreaterThan(5);

  // Losing the window pauses as well.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('Escape'); // Esc closes the dialog like Continue
  await expect(page.getByRole('dialog', { name: 'Paused' })).toHaveCount(0);
  await page.clock.runFor(100);
  await expect(area(page)).toHaveAttribute('data-phase', 'countdown');
  expectClean(w);
});

test('leaving mid-run keeps the practice as a "quit" session and is not an attempt', async ({
  page,
}) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  await page.clock.runFor(2500);
  await page.keyboard.press('Escape');
  await page
    .getByRole('dialog', { name: 'Paused' })
    .getByRole('button', { name: 'Back to the map' })
    .click();
  await expect(page.getByRole('heading', { name: `Hi, ${NAME}!` })).toBeVisible();

  const saved = await savedProfile(page);
  expect(saved.sessions[saved.sessions.length - 1]).toMatchObject({
    unitId: 'G1.1',
    result: 'quit',
    stars: 0,
  });
  expect(saved.progress.units['G1.1']).toBeUndefined();
  expectClean(w);
});

test('changing the language during a run keeps the same game going', async ({ page }) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  await page.clock.runFor(5000);
  const drops = await area(page).getAttribute('data-drops');
  expect(drops).not.toBe('');

  await page.getByRole('button', { name: 'Tiếng Việt' }).click();
  await expect(hudItem(page, 'Điểm')).toBeVisible();
  await page.clock.runFor(100);
  await expect(area(page)).toHaveAttribute('data-phase', 'playing');
  expect(await area(page).getAttribute('data-drops')).not.toBe('');

  await playPerfectly(page);
  await expect(page.getByRole('heading', { name: 'Ngôi nhà an toàn rồi!' })).toBeVisible();
  expectClean(w);
});

test('the canvas really draws: sky, house and drops, at the size of its box', async ({ page }) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  await page.clock.runFor(3000);

  const info = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.game-canvas');
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const colours = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      colours.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
    }
    return {
      colours: colours.size,
      width: canvas.width,
      cssWidth: canvas.clientWidth,
      dpr: window.devicePixelRatio,
      ratio: canvas.width / canvas.height,
    };
  });
  expect(info).not.toBeNull();
  expect(info?.colours ?? 0).toBeGreaterThan(8);
  expect(info?.width).toBe(Math.round((info?.cssWidth ?? 0) * Math.min(info?.dpr ?? 1, 2)));
  expect(info?.ratio ?? 0).toBeCloseTo(1280 / 430, 1);
  expectClean(w);
});

test('the game fits one screen at 1366x650 without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expectClean(w);
});

test('AC-M2.8 (automated approximation): ten runs in a row do not grow the heap', async ({
  page,
}, testInfo) => {
  const w = await playerWithGamesOpen(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const heapMb = async (): Promise<number> => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const used = metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0;
    return used / (1024 * 1024);
  };

  await startPlaying(page);
  await letItFlood(page);
  const first = await heapMb(); // after one full run: caches and fonts are warm

  for (let run = 2; run <= 10; run++) {
    await page.clock.runFor(700);
    await page.keyboard.press('Enter');
    await page.clock.runFor(3100);
    await letItFlood(page);
  }
  const last = await heapMb();
  testInfo.annotations.push({
    type: 'heap',
    description: `after run 1: ${first.toFixed(2)} MB, after run 10: ${last.toFixed(2)} MB`,
  });
  console.log(`Heap after run 1 ${first.toFixed(2)} MB, after run 10 ${last.toFixed(2)} MB`);
  expect(last - first).toBeLessThan(3);
  expectClean(w);
});

test('owner request: a correct pop pushes the water back down, and the HUD shows it', async ({
  page,
}) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  const water = (): Promise<string> =>
    hudItem(page, 'Water')
      .locator('strong')
      .textContent()
      .then((text) => text ?? '');

  // Let the first drop fall into the water: a miss adds 10%.
  for (let i = 0; i < 80 && (await water()) === '0%'; i++) await page.clock.runFor(250);
  expect(await water()).toBe('10%');

  // Every drop on screen is popped: each one takes 2% off, not a pixel.
  const onScreen = ((await area(page).getAttribute('data-drops')) ?? '')
    .split(',')
    .filter(Boolean).length;
  expect(onScreen).toBeGreaterThan(0);
  await typeFallingDrops(page);
  await page.clock.runFor(50);
  expect(await water()).toBe(10 - 2 * onScreen + '%');
  expectClean(w);
});

test('owner request: winning without enough accuracy is "So close!", not a pass', async ({
  page,
}) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);

  // Ten slips before ten different drops: 70 clean of 80 is 87%, below the 90% mark of G1.1.
  let slips = 0;
  for (let i = 0; i < 4000; i++) {
    await page.clock.runFor(250);
    const phase = await phaseOf(page);
    if (phase === 'won' || phase === 'flooded' || phase === 'summary') break;
    if (((await area(page).getAttribute('data-drops')) ?? '') !== '' && slips < 10) {
      await page.keyboard.type('#');
      slips += 1;
    }
    await typeFallingDrops(page);
  }
  await page.clock.runFor(1000);

  await expect(page.getByRole('heading', { name: 'So close!' })).toBeVisible();
  await expect(page.getByText(/this game needs 90% accuracy/)).toBeVisible();
  await expect(page.getByRole('img', { name: /of 3 stars/ })).toHaveCount(0);
  const saved = await savedProfile(page);
  expect(saved.sessions[saved.sessions.length - 1]).toMatchObject({
    unitId: 'G1.1',
    result: 'failed',
    stars: 0,
  });
  expect(saved.progress.units['G1.1']).toMatchObject({ passed: false, attempts: 1 });
  expect(saved.records.top).toHaveLength(0);
  expectClean(w);
});

test('G1.3 is a fire game: fireballs with words, flames instead of water', async ({
  page,
}, testInfo) => {
  const w = await playerWithGamesOpen(page);
  await expect(page.locator('li[data-unit="G1.3"] .unit-icon')).toHaveText('🔥');
  await openIntro(page, 'G1.3', 'Fire: short words');
  await expect(page.getByText(/Stop all 60 fireballs/)).toBeVisible();
  await expect(page.getByText(/at least 70% of your letters/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('fire-intro.png') });

  await page.keyboard.press('Enter');
  await expect(area(page)).toHaveAttribute('data-theme', 'fire');
  await page.clock.runFor(3100);
  await expect(area(page)).toHaveAttribute('data-phase', 'playing');
  await expect(hudItem(page, 'Fire')).toBeVisible();
  await expect(hudItem(page, 'Water')).toHaveCount(0);

  // Let the first fireballs reach the ground so there are flames to look at.
  for (let i = 0; i < 120; i++) {
    await page.clock.runFor(250);
    if (
      Number.parseInt((await hudItem(page, 'Fire').locator('strong').textContent()) ?? '0', 10) >=
      30
    )
      break;
  }
  await page.screenshot({ path: testInfo.outputPath('fire-burning.png') });

  // Words are typed whole; a word locks its fireball.
  await playPerfectly(page);
  const saved = await savedProfile(page);
  const last = saved.sessions[saved.sessions.length - 1];
  expect(last?.unitId).toBe('G1.3');
  expect(['passed', 'failed', 'flooded']).toContain(last?.result);
  expectClean(w);
});

test('G1.3 played well: passes, and the summary talks about fire', async ({ page }, testInfo) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page, 'G1.3', 'Fire: short words');
  // Play it right from the start this time (the fireballs of the other test are gone).
  await playPerfectly(page);
  await page.screenshot({ path: testInfo.outputPath('fire-won.png') });
  await expect(page.getByRole('heading', { name: 'The house is safe!' })).toBeVisible();
  await expect(page.getByText('Every fireball is out and the house is safe.')).toBeVisible();
  await expect(page.getByText('Highest fire')).toBeVisible();
  await expect(page.getByText('Of the best score')).toBeVisible();
  const saved = await savedProfile(page);
  expect(saved.progress.units['G1.3']).toMatchObject({ passed: true });
  expectClean(w);
});

test('owner request: an instant, perfect run reaches the top 5% of the score', async ({ page }) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  await playPerfectly(page);
  await expect(page.getByRole('heading', { name: 'The house is safe!' })).toBeVisible();
  await expect(page.getByText(/Lightning fingers!/)).toBeVisible();
  expectClean(w);
});

test('a flooded fire game says the house caught fire', async ({ page }) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page, 'G1.3', 'Fire: short words');
  await letItFlood(page);
  await expect(page.getByRole('heading', { name: 'Oh no! The house caught fire.' })).toBeVisible();
  await expect(page.getByText('Highest fire')).toBeVisible();
  expectClean(w);
});

test('owner request: at 75% everything speeds up, and the game says so', async ({
  page,
}, testInfo) => {
  const w = await playerWithGamesOpen(page);
  await startPlaying(page);
  await expect(area(page)).toHaveAttribute('data-surge', 'false');

  // (play time in tenths of a second, drops released so far), split by whether the rush is on
  const calm: [number, number][] = [];
  const rush: [number, number][] = [];
  for (let i = 0; i < 4000; i++) {
    await page.clock.runFor(250);
    const phase = await phaseOf(page);
    if (phase === 'won' || phase === 'flooded' || phase === 'summary') break;
    const spawned = Number.parseInt(
      ((await hudItem(page, 'Drops').locator('strong').textContent()) ?? '0').split('/')[0] ?? '0',
      10,
    );
    const tenths = Number(await area(page).getAttribute('data-active'));
    if ((await area(page).getAttribute('data-surge')) === 'true') {
      if (rush.length === 0) {
        // The rush starts right after the 60th of 80 drops is out.
        expect(spawned).toBe(60);
        await page.screenshot({ path: testInfo.outputPath('game-surge.png') });
      }
      rush.push([tenths, spawned]);
    } else {
      expect(spawned).toBeLessThanOrEqual(60);
      if (spawned >= 10) calm.push([tenths, spawned]);
    }
    await typeFallingDrops(page);
  }
  await page.clock.runFor(1000);

  const rate = (samples: [number, number][]): number => {
    const first = samples[0] as [number, number];
    const last = samples[samples.length - 1] as [number, number];
    return (last[1] - first[1]) / ((last[0] - first[0]) / 10); // drops per second
  };
  expect(rush.length).toBeGreaterThan(20);
  // Drops arrive about twice as fast once the rush is on.
  expect(rate(rush) / rate(calm)).toBeGreaterThan(1.6);
  expect(rate(rush) / rate(calm)).toBeLessThan(2.8);
  await expect(page.getByRole('heading', { name: 'The house is safe!' })).toBeVisible();
  expectClean(w);
});

test('the intro warns about the final rush', async ({ page }) => {
  const w = await playerWithGamesOpen(page);
  await openIntro(page);
  await expect(page.getByText(/after 75% of the way, everything speeds up/)).toBeVisible();
  await expect(page.getByText(/twice as many drops fall/)).toBeVisible();
  expectClean(w);
});
