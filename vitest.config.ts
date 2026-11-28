import { defineConfig } from 'vitest/config';

// Windows note: run from a shell whose cwd uses an upper-case drive letter ("C:\..."). With "c:\..."
// Vitest loads two copies of itself and every test fails with "reading 'config'".
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
});
