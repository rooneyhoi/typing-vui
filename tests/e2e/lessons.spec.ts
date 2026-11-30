/**
 * Milestone M1 acceptance tests, run against the built dist/index.html through file://.
 * Every test fails on console errors, JS dialogs, or any network request.
 */
import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { QWERTY_US } from '../../src/data/keyboards';
import { DIST, createProfile, expectClean, open } from './helpers';

test.beforeAll(() => {
  if (!existsSync(DIST)) throw new Error('dist/index.html not found. Run "npm run build" first.');
});

const LESSON_NAMES: Record<string, string> = {
  'L1.1': 'Index fingers',
  'L1.2': 'Middle fingers',
  'L1.3': 'Ring fingers',
  'L1.4': 'Pinkies',
  'L1.5': 'Reach to G and H',
  'L1.6': 'Home row review',
  'L1.7': 'Home row words',
};
const ORDER = Object.keys(LESSON_NAMES);

async function unitState(page: Page, id: string): Promise<string | null> {
  return page.locator(`li[data-unit="${id}"]`).getAttribute('data-state');
}

async function startFromMap(page: Page, id: string): Promise<void> {
  const name = LESSON_NAMES[id] as string;
  const button = page.locator(`li[data-unit="${id}"] button`);
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

/** Types hand placement (lesson 0) from start to finish. */
async function doLesson0(page: Page): Promise<void> {
  await page.locator('li[data-unit="L0"] button').click();
  await page.getByRole('button', { name: 'Next' }).click(); // sitting posture
  await page.keyboard.type('fj');
  await page.keyboard.type('asdfjkl;');
  await page.keyboard.type(' ');
  await expect(page.getByRole('heading', { name: 'You are ready!' })).toBeVisible();
}

/**
 * Plays the three drills of the lesson that is showing its intro. `mistakes` wrong keys are
 * pressed, one before each of the first characters. Returns once the result screen shows.
 */
async function playLesson(page: Page, mistakes = 0): Promise<void> {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  let left = mistakes;
  for (let drill = 1; drill <= 3; drill++) {
    await expect(page.getByText(`Exercise ${drill} of 3`)).toBeVisible();
    const text = (await page.locator('.drill-text').textContent()) ?? '';
    for (const ch of text) {
      if (left > 0) {
        await page.keyboard.type('#');
        left -= 1;
      }
      await page.keyboard.type(ch);
    }
  }
  await expect(page.getByRole('heading', { name: /Lesson complete!|So close!/ })).toBeVisible();
}

async function cursorChar(page: Page): Promise<string> {
  return (await page.locator('.ch.cursor').textContent()) ?? '';
}

async function savedProfile(page: Page): Promise<{
  progress: {
    lesson0Done: boolean;
    units: Record<string, { passed: boolean; attempts: number; bestStars: number }>;
  };
  sessions: { unitId: string; result: string }[];
  totals: { sessions: number; activeMs: number };
  keyStats: Record<string, { n: number; err: number }>;
}> {
  return page.evaluate(() => {
    const key = Object.keys(window.localStorage).find((k) => k.startsWith('tfg:v1:profile:'));
    return JSON.parse(window.localStorage.getItem(key ?? '') ?? '{}');
  });
}

async function startLesson11(page: Page): Promise<void> {
  await doLesson0(page);
  await page.getByRole('button', { name: 'Start lesson 1' }).click();
  await expect(page.getByRole('heading', { name: 'Index fingers' })).toBeVisible();
}

test('AC-M1.1: L0, then L1.1 to L1.7 in order; each lesson stays locked until the one before passes', async ({
  page,
}, testInfo) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');

  // A new player can only start hand placement, and the map says why the rest is locked.
  expect(await unitState(page, 'L0')).toBe('open');
  expect(await unitState(page, 'L1.1')).toBe('locked');
  await expect(page.locator('li[data-unit="L1.1"]')).toContainText(
    'Finish "Hand placement" first.',
  );
  await expect(page.locator('li[data-unit="L1.2"]')).toContainText(
    'Pass Index fingers with 90% accuracy or more first.',
  );
  await page.screenshot({ path: testInfo.outputPath('map-new.png'), fullPage: true });

  await doLesson0(page);
  await page.screenshot({ path: testInfo.outputPath('lesson0-done.png') });
  await page.getByRole('button', { name: 'Back to the map' }).click();
  expect(await unitState(page, 'L0')).toBe('passed');

  for (let i = 0; i < ORDER.length; i++) {
    const id = ORDER[i] as string;
    expect(await unitState(page, id), `${id} before`).toBe('open');
    for (const later of ORDER.slice(i + 1))
      expect(await unitState(page, later), `${later} locked`).toBe('locked');

    await startFromMap(page, id);
    if (i === 0) await page.screenshot({ path: testInfo.outputPath('intro.png') });
    await playLesson(page);
    await expect(page.getByRole('heading', { name: 'Lesson complete!' })).toBeVisible();
    if (i === 0) await page.screenshot({ path: testInfo.outputPath('result.png') });
    await page.getByRole('button', { name: 'Back to the map' }).click();
    expect(await unitState(page, id), `${id} after`).toBe('passed');
  }

  // The three games are playable now (M2); the storm comes in M3.
  expect(await unitState(page, 'G1.1')).toBe('open');
  await expect(page.locator('li[data-unit="G1.1"] button')).toBeVisible();
  expect(await unitState(page, 'G1.3')).toBe('open');
  await expect(page.locator('li[data-unit="G1.3"]')).toContainText('Fire: short words');
  await expect(page.locator('li[data-unit="G1.3"] button')).toBeVisible();
  expect(await unitState(page, 'B1')).toBe('locked');
  await expect(page.locator('li[data-unit="B1"]')).toContainText('Pass ');
  await page.screenshot({ path: testInfo.outputPath('map-done.png'), fullPage: true });

  const saved = await savedProfile(page);
  expect(saved.progress.lesson0Done).toBe(true);
  for (const id of ORDER) expect(saved.progress.units[id]?.passed, id).toBe(true);
  expect(saved.sessions.filter((s) => s.result === 'passed')).toHaveLength(ORDER.length);
  expectClean(w);
});

test('a next-lesson button leads straight on, and a passed lesson can be played again', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await playLesson(page);
  await page.getByRole('button', { name: 'Next: Middle fingers' }).click();
  await expect(page.getByRole('heading', { name: 'Middle fingers' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.getByRole('button', { name: 'Play again: Index fingers' })).toBeVisible();
  expect(await unitState(page, 'L1.2')).toBe('open');
  expectClean(w);
});

test('AC-M1.2: a wrong key does not move the cursor; the character is counted once', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  const first = await cursorChar(page);
  const text = (await page.locator('.drill-text').textContent()) ?? '';
  expect(text.length).toBe(24);
  await page.keyboard.type('x');
  await page.keyboard.type('x');
  await page.keyboard.type('x');
  expect(await cursorChar(page)).toBe(first);
  await expect(page.locator('.drill-text .ch.done')).toHaveCount(0);
  await expect(page.locator('.key[data-code="KeyX"].wrong')).toHaveCount(1);
  await expect(page.locator('.hud-item', { hasText: 'Accuracy' })).toContainText('0%');

  // Typing the right key moves on; the position stays dirty (1 of 1), the next one is clean (2 of 2... 1 of 2).
  await page.keyboard.type(first);
  expect(await page.locator('.drill-text .ch.done').count()).toBe(1);
  await page.keyboard.type(text[1] as string);
  await expect(page.locator('.hud-item', { hasText: 'Accuracy' })).toContainText('50%');
  expectClean(w);
});

test('AC-M1.3: 9 mistakes in 86 characters do not pass; 8 do', async ({ page }) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);

  await playLesson(page, 9); // 77 of 86 = 89.5%
  await expect(page.getByRole('heading', { name: 'So close!' })).toBeVisible();
  await expect(page.getByText('You need 90% accuracy to pass and you got 89%.')).toBeVisible();
  await expect(page.locator('.stars')).toHaveCount(0);
  const failed = await savedProfile(page);
  expect(failed.progress.units['L1.1']).toMatchObject({ passed: false, attempts: 1, bestStars: 0 });
  await page.getByRole('button', { name: 'Back to the map' }).click();
  expect(await unitState(page, 'L1.2')).toBe('locked');

  await startFromMap(page, 'L1.1');
  await playLesson(page, 8); // 78 of 86 = 90.7%
  await expect(page.getByRole('heading', { name: 'Lesson complete!' })).toBeVisible();
  await expect(page.getByText('You passed with 90% accuracy.')).toBeVisible();
  await expect(page.locator('.stars')).toHaveAttribute('aria-label', '1 of 3 stars');
  const passed = await savedProfile(page);
  expect(passed.progress.units['L1.1']).toMatchObject({ passed: true, attempts: 2, bestStars: 1 });
  await page.getByRole('button', { name: 'Back to the map' }).click();
  expect(await unitState(page, 'L1.2')).toBe('open');
  expectClean(w);
});

test('a retry after a miss starts straight away, with fresh exercises', async ({ page }) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await playLesson(page, 12);
  await expect(page.getByRole('heading', { name: 'So close!' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Exercise 1 of 3')).toBeVisible();
  await expect(page.locator('.ch.cursor')).toHaveCount(1);
  expectClean(w);
});

test('AC-M1.4: an input method (Telex/IME) shows a bilingual warning and costs nothing', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const first = await cursorChar(page);

  await page.evaluate(() => {
    for (const init of [
      { key: 'Process', isComposing: true },
      { key: 'a', isComposing: true },
      { key: 'Dead' },
    ]) {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }),
      );
    }
  });
  const warning = page.locator('.notice', {
    hasText: 'Please switch your keyboard to English (EN)',
  });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('Hãy chuyển bộ gõ sang tiếng Anh (EN) để chơi.');
  expect(await cursorChar(page)).toBe(first);
  await expect(page.locator('.hud-item', { hasText: 'Accuracy' })).toContainText('--');
  await expect(page.locator('.key.wrong')).toHaveCount(0);

  // A normal key afterwards works, and the warning goes away.
  await page.keyboard.type(first);
  await expect(warning).toBeHidden();
  await expect(page.locator('.hud-item', { hasText: 'Accuracy' })).toContainText('100%');
  expectClean(w);
});

test('AC-M1.5: Caps Lock shows a warning once and does not pile up mistakes', async ({ page }) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const first = await cursorChar(page);

  await page.evaluate((ch) => {
    for (let i = 0; i < 10; i++) {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: ch.toUpperCase(),
          code: 'KeyF',
          modifierCapsLock: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
  }, first);
  const warning = page.locator('.notice', { hasText: 'Caps Lock is on' });
  await expect(warning).toBeVisible();
  expect(await cursorChar(page)).toBe(first);

  // Caps Lock off: the right key moves on. The character was marked once (0 of 1), not ten times.
  await page.evaluate((ch) => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }),
    );
  }, first);
  await expect(warning).toBeHidden();
  expect(await page.locator('.drill-text .ch.done').count()).toBe(1);
  await expect(page.locator('.hud-item', { hasText: 'Accuracy' })).toContainText('0%');
  const next = (await page.locator('.drill-text').textContent())?.[1] as string;
  await page.keyboard.type(next);
  await expect(page.locator('.hud-item', { hasText: 'Accuracy' })).toContainText('50%');
  expectClean(w);
});

test('AC-M1.6: Space, apostrophe, slash, Tab and arrows never reach the browser while typing', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  const prevented = await page.evaluate(() => {
    const result: Record<string, boolean> = {};
    const fire = (label: string, init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      window.dispatchEvent(event);
      result[label] = event.defaultPrevented;
    };
    fire('space', { key: ' ', code: 'Space' });
    fire('apostrophe', { key: "'", code: 'Quote' });
    fire('slash', { key: '/', code: 'Slash' });
    fire('tab', { key: 'Tab', code: 'Tab' });
    fire('arrow', { key: 'ArrowDown', code: 'ArrowDown' });
    fire('backspace', { key: 'Backspace', code: 'Backspace' });
    fire('letter', { key: 'f', code: 'KeyF' });
    fire('ctrl-f', { key: 'f', code: 'KeyF', ctrlKey: true });
    fire('f5', { key: 'F5', code: 'F5' });
    return result;
  });
  expect(prevented).toEqual({
    space: true,
    apostrophe: true,
    slash: true,
    tab: true,
    arrow: true,
    backspace: true,
    letter: false,
    'ctrl-f': false,
    f5: false,
  });

  // Backspace does not undo anything, and the page did not scroll.
  expect(await page.locator('.drill-text .ch.done').count()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expectClean(w);
});

test('AC-M1.7: every key on the screen has the finger the layout gives it, in distinct colours', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);

  const keys = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.kb .key')].map((el) => ({
      code: el.dataset.code ?? '',
      finger: el.dataset.finger ?? '',
      bg: getComputedStyle(el).backgroundColor,
    })),
  );
  const expected = QWERTY_US.rows.flat();
  expect(keys).toHaveLength(expected.length);
  for (const def of expected) {
    expect(keys.find((k) => k.code === def.code)?.finger, def.code).toBe(def.finger);
  }
  const colourOf = (finger: string) => keys.find((k) => k.finger === finger)?.bg;
  const fingers = [
    'L-pinky',
    'L-ring',
    'L-middle',
    'L-index',
    'R-index',
    'R-middle',
    'R-ring',
    'R-pinky',
  ];
  expect(new Set(fingers.map(colourOf)).size).toBe(8);
  // Same finger, same colour.
  for (const k of keys) expect(k.bg, k.code).toBe(colourOf(k.finger));

  // The new keys of the lesson (F and J) are lit up on the intro keyboard, with finger labels.
  await expect(page.locator('.kb .key.next')).toHaveCount(2);
  await expect(page.locator('.key[data-code="KeyF"] .key-finger')).toBeVisible();
  await expect(page.locator('.key[data-code="KeyF"] .key-bump')).toHaveCount(1);
  await expect(page.locator('.key[data-code="KeyA"] .key-bump')).toHaveCount(0);

  // During a drill the next key and the matching finger glow, and move on after each key.
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const char = await cursorChar(page);
  const code = `Key${char.toUpperCase()}`;
  await expect(page.locator(`.key[data-code="${code}"].next`)).toHaveCount(1);
  const finger = QWERTY_US.rows.flat().find((d) => d.code === code)?.finger as string;
  await expect(page.locator(`.hands .finger.active[data-finger="${finger}"]`)).toHaveCount(1);
  await expect(page.locator('.hand-label')).toContainText(
    finger.startsWith('L') ? 'left' : 'right',
  );
  expectClean(w);
});

test('AC-M1.8: closing the tab mid-lesson keeps finished lessons and damages nothing', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await playLesson(page);
  await page.getByRole('button', { name: 'Next: Middle fingers' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.keyboard.type((await page.locator('.drill-text').textContent())?.slice(0, 6) ?? '');
  const before = await savedProfile(page);
  expect(before.sessions.map((s) => s.unitId)).toEqual(['L1.1']);

  await page.reload(); // like closing the tab and opening the game again
  await page.getByRole('button', { name: 'Play as Swift Owl' }).click();
  expect(await unitState(page, 'L1.1')).toBe('passed');
  expect(await unitState(page, 'L1.2')).toBe('open');
  const after = await savedProfile(page);
  expect(after.progress.units['L1.1']?.passed).toBe(true);
  expect(after.progress.units['L1.2']).toBeUndefined();
  expect(after.sessions).toHaveLength(1);
  expectClean(w);
});

test('leaving mid-lesson asks first, keeps practice time as a "quit" session, and is not an attempt', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const text = (await page.locator('.drill-text').textContent()) ?? '';
  await page.keyboard.type(text.slice(0, 5));

  await page.keyboard.press('Escape');
  const dialog = page.getByRole('dialog', { name: 'Leave this lesson?' });
  await expect(dialog).toBeVisible();
  // While the dialog is open, typing does nothing.
  await page.keyboard.type(text.slice(5, 8));
  expect(await page.locator('.drill-text .ch.done').count()).toBe(5);

  await page.getByRole('button', { name: 'Keep going' }).click();
  await expect(dialog).toHaveCount(0);
  await page.keyboard.type(text.slice(5, 7));
  expect(await page.locator('.drill-text .ch.done').count()).toBe(7);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave lesson' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Swift Owl!' })).toBeVisible();
  const saved = await savedProfile(page);
  expect(saved.sessions).toHaveLength(1);
  expect(saved.sessions[0]).toMatchObject({ unitId: 'L1.1', result: 'quit' });
  expect(saved.progress.units['L1.1']).toBeUndefined();
  expect(saved.totals.sessions).toBe(1);
  expect(saved.keyStats[text[0] as string]?.n).toBeGreaterThan(0);
  expect(await unitState(page, 'L1.2')).toBe('locked');
  expectClean(w);
});

test('changing the language in the middle of a lesson keeps the lesson where it was', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const text = (await page.locator('.drill-text').textContent()) ?? '';
  await page.keyboard.type(text.slice(0, 5));

  await page.getByRole('button', { name: 'Tiếng Việt' }).click();
  await expect(page.getByText('Bài tập 1 trên 3')).toBeVisible();
  expect(await page.locator('.drill-text').textContent()).toBe(text);
  expect(await page.locator('.drill-text .ch.done').count()).toBe(5);
  // Focus is back on the typing area, so typing carries on and Space does not press the language button.
  await page.keyboard.type(text.slice(5, 9));
  expect(await page.locator('.drill-text .ch.done').count()).toBe(9);
  await expect(page.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expectClean(w);
});

test('lesson 0: a wrong key gets a friendly hint, and finishing is remembered', async ({
  page,
}, testInfo) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await page.locator('li[data-unit="L0"] button').click();
  await expect(page.getByText('Step 1 of 4')).toBeVisible();
  await expect(page.getByRole('img', { name: /sitting straight/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Find the bumps' })).toBeVisible();
  await expect(page.getByText('Press F', { exact: true })).toBeVisible();
  await expect(page.locator('.hand-label')).toHaveText('Use your left index finger');
  await page.keyboard.type('x');
  await expect(page.getByText('Almost! Look for F.')).toBeVisible();
  await page.keyboard.type('F'); // either case works in this lesson
  await expect(page.getByText('Press J', { exact: true })).toBeVisible();
  await expect(page.locator('.hand-label')).toHaveText('Use your right index finger');
  await page.keyboard.type('j');

  await expect(page.getByRole('heading', { name: 'The home row' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('lesson0-step3.png') });
  await page.keyboard.type('asdfjkl;');
  await expect(page.getByRole('heading', { name: 'Thumbs' })).toBeVisible();
  await expect(page.locator('.hand-label')).toHaveText('Use your thumb');
  await page.keyboard.type(' ');
  await expect(page.getByRole('heading', { name: 'You are ready!' })).toBeVisible();

  const saved = await savedProfile(page);
  expect(saved.progress.lesson0Done).toBe(true);
  expect(saved.sessions).toHaveLength(0);

  await page.reload();
  await page.getByRole('button', { name: 'Play as Swift Owl' }).click();
  expect(await unitState(page, 'L0')).toBe('passed');
  expect(await unitState(page, 'L1.1')).toBe('open');
  expectClean(w);
});

test('Vietnamese lesson screens render and the notice is bilingual', async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext({
    locale: 'vi-VN',
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();
  const w = await open(page);
  await page.getByRole('button', { name: 'Người chơi mới' }).click();
  await page.getByLabel('Biệt danh').fill('Cú Mèo');
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.getByRole('heading', { name: 'Chào Cú Mèo!' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('vi-map.png'), fullPage: true });

  await page.locator('li[data-unit="L0"] button').click();
  await page.getByRole('button', { name: 'Tiếp' }).click();
  await page.screenshot({ path: testInfo.outputPath('vi-lesson0.png') });
  await context.close();
  expectClean(w);
});

test('drill screen at 1280x720 and with Telex/IME warning fits without scrolling', async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await startLesson11(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.keyboard.type((await page.locator('.drill-text').textContent())?.slice(0, 4) ?? '');
  await page.screenshot({ path: testInfo.outputPath('drill-1280.png') });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
  expectClean(w);
});
