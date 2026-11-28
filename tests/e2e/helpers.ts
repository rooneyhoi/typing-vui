/** Shared helpers for the Playwright tests that open dist/index.html through file://. */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, type Page } from '@playwright/test';

export const DIST = fileURLToPath(new URL('../../dist/index.html', import.meta.url));
export const PAGE_URL = pathToFileURL(DIST).href;

export interface Watch {
  problems: string[];
  requests: string[];
  dialogs: string[];
}

export function watch(page: Page): Watch {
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

export function expectClean(w: Watch): void {
  expect(w.problems).toEqual([]);
  expect(w.dialogs).toEqual([]);
  const bad = w.requests.filter((u) => !/^(file|data|blob):/.test(u));
  expect(bad).toEqual([]);
}

export async function open(page: Page): Promise<Watch> {
  const w = watch(page);
  await page.goto(PAGE_URL);
  return w;
}

export async function createProfile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New player' }).click();
  await page.getByLabel('Nickname').fill(name);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible();
}

export async function readExport(
  page: Page,
  buttonName: string | RegExp,
): Promise<{ text: string; file: string }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: buttonName }).click(),
  ]);
  return { text: readFileSync(await download.path(), 'utf8'), file: download.suggestedFilename() };
}

export async function storageKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Object.keys(window.localStorage).sort());
}

export async function deleteProfile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `Delete ${name}` }).click();
  await page.getByRole('button', { name: 'I still want to delete' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByRole('button', { name: `Play as ${name}` })).toHaveCount(0);
}
