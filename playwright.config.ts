import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests/e2e', testMatch: '**/*.spec.ts', timeout: 180_000, retries: 0,
  reporter: 'list', use: { headless: true, trace: 'off', screenshot: 'off', video: 'off' } });
