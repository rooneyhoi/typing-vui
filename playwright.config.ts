import { defineConfig } from '@playwright/test';

// Smoke tests open dist/index.html via file:// (see tests/e2e/file-smoke.spec.ts).
// They need `npm run build` first; the spec fails with a clear message if dist/ is missing.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { acceptDownloads: true },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
