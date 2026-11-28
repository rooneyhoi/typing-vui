/**
 * Opens the built dist/index.html through file:// (exactly how a student will run it) and walks
 * the M0 acceptance tests. Fails on any console error, page error, JS dialog, or network request
 * that is not file:, data: or blob:.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const DIST = fileURLToPath(new URL('../../dist/index.html', import.meta.url));
const PAGE_URL = pathToFileURL(DIST).href;

interface Watch {
  problems: string[];
  requests: string[];
  dialogs: string[];
}

function watch(page: Page): Watch {
  const w: Watch = { problems: [], requests: [], dialogs: [] };
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning')
      w.problems.push(`console.${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => w.problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => w.requests.push(r.url()));
  page.on('dialog', async (d) => {
    w.dialogs.push(d.message());
    await d.dismiss();
  });
  return w;
}

function expectClean(w: Watch): void {
  expect(w.problems).toEqual([]);
  expect(w.dialogs).toEqual([]);
  const bad = w.requests.filter((u) => !/^(file|data|blob):/.test(u));
  expect(bad).toEqual([]);
}

async function open(page: Page): Promise<Watch> {
  const w = watch(page);
  await page.goto(PAGE_URL);
  return w;
}

async function createProfile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Nickname').fill(name);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible();
}

async function readExport(
  page: Page,
  buttonName: string | RegExp,
): Promise<{ text: string; file: string }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: buttonName }).click(),
  ]);
  return { text: readFileSync(await download.path(), 'utf8'), file: download.suggestedFilename() };
}

async function storageKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Object.keys(window.localStorage).sort());
}

async function deleteProfile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `Delete ${name}` }).click();
  await page.getByRole('button', { name: 'I still want to delete' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByRole('button', { name: `Play as ${name}` })).toHaveCount(0);
}

test.beforeAll(() => {
  if (!existsSync(DIST)) throw new Error('dist/index.html not found. Run "npm run build" first.');
});

test('AC-M0.1/0.2: opens from file://, no errors, no network, hard rules hold in the output', async ({
  page,
}) => {
  const w = await open(page);
  await expect(page.getByRole('heading', { name: 'Who is playing?' })).toBeVisible();

  const html = readFileSync(DIST, 'utf8');
  expect(html).not.toMatch(/type="module"/);
  expect(html).toContain("connect-src 'none'");
  expect(html).toContain("default-src 'none'");
  expect(html).not.toMatch(/<script[^>]+src=/);

  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(csp).toContain("connect-src 'none'");
  expectClean(w);
});

test('AC-M0.3: two profiles and the language survive a reload; keys use the tfg:v1: prefix', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await page.getByRole('button', { name: 'Switch player' }).click();
  await createProfile(page, 'Brave Fox');

  await page.getByRole('button', { name: 'Tiếng Việt' }).click();
  await expect(page.getByRole('heading', { name: 'Chào Brave Fox!' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ai đang chơi nào?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chơi với tên Swift Owl' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chơi với tên Brave Fox' })).toBeVisible();

  const keys = await storageKeys(page);
  expect(keys.length).toBeGreaterThanOrEqual(4);
  expect(keys.every((k) => k.startsWith('tfg:v1:'))).toBe(true);
  expect(keys).toContain('tfg:v1:index');
  expect(keys).toContain('tfg:v1:global');
  expect(keys.filter((k) => k.startsWith('tfg:v1:profile:'))).toHaveLength(2);
  expect(keys).not.toContain('tfg:v1:probe');
  expectClean(w);
});

test('AC-M0.4: export, delete (2 steps), import again restores the profile', async ({ page }) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await page.getByRole('button', { name: 'Backup', exact: true }).click();

  const { text, file } = await readExport(page, 'Save Swift Owl');
  expect(file).toMatch(/^typing-fun_swift-owl_\d{4}-\d{2}-\d{2}\.json$/);
  const exported = JSON.parse(text) as {
    app: string;
    profiles: { id: string; name: string }[];
    checksum: string;
  };
  expect(exported.app).toBe('typing-fun-game');
  expect(exported.checksum).toMatch(/^cyrb53:/);

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.locator('#last-backup')).toHaveText('Last backup: today');

  await page.getByRole('button', { name: 'Switch player' }).click();
  await deleteProfile(page, 'Swift Owl');
  await expect(page.getByText('No players yet')).toBeVisible();

  await page.getByRole('button', { name: 'Restore from a backup file' }).click();
  await page
    .locator('#import-file')
    .setInputFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByRole('dialog', { name: 'Check before restoring' })).toBeVisible();
  await expect(page.getByText('New player on this computer')).toBeVisible();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('Restored 1 player.')).toBeVisible();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Play as Swift Owl' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Swift Owl!' })).toBeVisible();

  const restoredId = await page.evaluate(() => {
    const index = JSON.parse(window.localStorage.getItem('tfg:v1:index') ?? '{}') as {
      profiles: { id: string }[];
    };
    return index.profiles[0]?.id;
  });
  expect(restoredId).toBe(exported.profiles[0]?.id);
  expectClean(w);
});

test('importing a file for a profile that already exists asks Merge or Replace', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  const { text } = await readExport(page, 'Save Swift Owl');

  await page
    .locator('#import-file')
    .setInputFiles({ name: 'again.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByText('This player is already here.')).toBeVisible();
  await expect(page.getByLabel('Merge (keep the best of both)')).toBeChecked();
  await page.getByLabel('Replace (use only the file)').check();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('Restored 1 player.')).toBeVisible();
  expectClean(w);
});

test('AC-M0.5: tampered and broken files give a clear message and change nothing', async ({
  page,
}) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  const { text } = await readExport(page, 'Save Swift Owl');
  const before = await page.evaluate(() =>
    JSON.stringify(Object.entries(window.localStorage).sort()),
  );

  const input = page.locator('#import-file');
  const message = page.locator('#import-message');

  // Hand-edited: still allowed, but with a warning and an explicit "Restore anyway".
  const tampered = text.replace('"points": 0', '"points": 99999');
  expect(tampered).not.toBe(text);
  await input.setInputFiles({
    name: 'edited.json',
    mimeType: 'application/json',
    buffer: Buffer.from(tampered),
  });
  await expect(page.getByText('may be damaged or changed by hand')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restore anyway' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await input.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{not json'),
  });
  await expect(message).toContainText('could not be read');
  await expect(message).toContainText('Nothing was changed');

  await input.setInputFiles({
    name: 'other.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"app":"something-else"}'),
  });
  await expect(message).toContainText('not a backup from this game');

  const newer = text.replace(
    '"schemaVersion": 1,\n  "appVersion"',
    '"schemaVersion": 2,\n  "appVersion"',
  );
  expect(newer).not.toBe(text);
  await input.setInputFiles({
    name: 'newer.json',
    mimeType: 'application/json',
    buffer: Buffer.from(newer),
  });
  await expect(message).toContainText('newer version');

  await input.setInputFiles({
    name: 'big.json',
    mimeType: 'application/json',
    buffer: Buffer.alloc(6 * 1024 * 1024, 120),
  });
  await expect(message).toContainText('too big');

  const after = await page.evaluate(() =>
    JSON.stringify(Object.entries(window.localStorage).sort()),
  );
  expect(after).toBe(before);
  expectClean(w);
});

test('AC-M0.6: markup in a nickname is shown as text and never runs', async ({ page }) => {
  const w = await open(page);
  const hostile = '<img src=x onerror=alert(1)>';
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Nickname').fill(hostile);
  await page.getByRole('button', { name: 'Start' }).click();

  // The input allows 16 characters, so what is stored is the first 16, kept as plain text.
  const shown = '<img src=x onerr';
  await expect(page.getByRole('heading', { name: `Hi, ${shown}!` })).toBeVisible();
  await expect(page.locator('main img')).toHaveCount(0);

  // Same through a hand-made import file that carries a longer hostile name.
  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  const { text } = await readExport(page, 'Save <img src=x onerr');
  const file = JSON.parse(text) as { profiles: { id: string; name: string }[]; checksum?: string };
  file.profiles[0]!.id = 'c'.repeat(32);
  file.profiles[0]!.name = '<script>alert(2)</script>';
  delete file.checksum;
  await page
    .locator('#import-file')
    .setInputFiles({
      name: 'x.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(file)),
    });
  await expect(page.getByRole('dialog')).toContainText('<script>alert(2)');
  await page.getByRole('button', { name: 'Restore anyway' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Switch player' }).click();
  await expect(page.getByRole('button', { name: 'Play as <script>alert(2)' })).toBeVisible();
  await expect(page.locator('main script, main img')).toHaveCount(0);
  expectClean(w);
});

test('AC-M0.7: blocked localStorage falls back to memory and shows the banner', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  const w = await open(page);
  await expect(page.getByRole('alert')).toContainText('only kept until you close this tab');
  await createProfile(page, 'Memory Owl');
  await expect(page.getByRole('alert')).toBeVisible();
  // It still works: export is available.
  await page.getByRole('button', { name: 'Back up now' }).click();
  await expect(page.getByRole('heading', { name: 'Backup and restore' })).toBeVisible();
  expectClean(w);
});

test('storage that fills up is reported with a way to back up', async ({ page }) => {
  const w = await open(page);
  await createProfile(page, 'Swift Owl');
  await page.getByRole('button', { name: 'Switch player' }).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: 'Rename Swift Owl' }).click();
  await page.getByRole('textbox', { name: 'Nickname' }).fill('Other Name');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('no more room to save')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back up' })).toBeVisible();
  expectClean(w);
});

test('AC-M0.8 + language: follows navigator.language and switches instantly', async ({
  browser,
}) => {
  const make = async (locale: string): Promise<[BrowserContext, Page, Watch]> => {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    return [context, page, await open(page)];
  };

  const [vnContext, vn, vnWatch] = await make('vi-VN');
  await expect(vn.getByRole('heading', { name: 'Ai đang chơi nào?' })).toBeVisible();
  await expect(vn.locator('html')).toHaveAttribute('lang', 'vi');
  await vn.getByRole('button', { name: 'English' }).click();
  await expect(vn.getByRole('heading', { name: 'Who is playing?' })).toBeVisible();
  expectClean(vnWatch);
  await vnContext.close();

  const [deContext, de, deWatch] = await make('de-DE');
  await expect(de.getByRole('heading', { name: 'Who is playing?' })).toBeVisible();
  expectClean(deWatch);
  await deContext.close();
});

test('Vietnamese text renders with the embedded fonts (all diacritics)', async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext({
    locale: 'vi-VN',
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();
  const w = await open(page);

  await page.getByRole('button', { name: 'Người chơi mới' }).click();
  // Every Vietnamese-specific letter from ARCHITECTURE.md section 9, in the nickname field.
  const letters = 'ắằẳẵặêếềểễệơờớởỡợưừứửữựđ';
  await page.getByLabel('Biệt danh').fill(letters.slice(0, 16));
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter((f) => f.status === 'loaded')
      .map((f) => `${f.family}|${f.weight}|${f.unicodeRange}`),
  );
  expect(loaded.some((f) => f.includes('Nunito') && f.includes('1EA0'))).toBe(true);
  expect(loaded.some((f) => f.includes('Baloo 2') && f.includes('1EA0'))).toBe(true);
  expect(loaded.some((f) => f.includes('Nunito') && /U\+0-FF/.test(f))).toBe(true);

  // Every title letter must be covered by a face we ship (no system-font fallback needed).
  const missing = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.cssText = 'font-family:Nunito;position:absolute;visibility:hidden';
    document.body.appendChild(probe);
    return ['Ắ', 'ằ', 'ể', 'ễ', 'ệ', 'ờ', 'ở', 'ỡ', 'ợ', 'ữ', 'ự', 'đ', 'Đ'].filter(
      (ch) => !document.fonts.check('16px Nunito', ch),
    );
  });
  expect(missing).toEqual([]);

  await page.screenshot({ path: testInfo.outputPath('vietnamese-create.png') });
  expectClean(w);
  await context.close();
});

test('keyboard: Enter submits the form, Esc closes dialogs, Tab stays inside a dialog', async ({
  page,
}) => {
  const w = await open(page);
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Nickname').fill('A');
  await page.getByLabel('Nickname').press('Enter');
  await expect(page.getByText('The nickname needs 2 to 16 characters.')).toBeVisible();

  await page.getByRole('button', { name: 'Random name' }).click();
  expect((await page.getByLabel('Nickname').inputValue()).length).toBeGreaterThanOrEqual(2);
  await page.getByLabel('Nickname').press('Enter');
  await expect(page.getByRole('heading', { name: /^Hi, / })).toBeVisible();

  await page.getByRole('button', { name: 'Switch player' }).click();
  await page.getByRole('button', { name: /^Delete / }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expectClean(w);
});
