import { defineConfig } from '@playwright/test';

// The smoke tests (smoke.spec.ts) run the app locally against a fake Supabase, so Playwright
// starts the dev server itself. The live intelligence test uses E2E_BASE_URL instead.
const SMOKE_PORT = 5199;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  timeout: 180_000,
  retries: 0,
  reporter: 'list',
  use: {
    headless: true,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    // Set PW_CHANNEL=chrome to use the installed Google Chrome instead of Playwright's Chromium.
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx vite --port ${SMOKE_PORT} --strictPort`,
        url: `http://localhost:${SMOKE_PORT}`,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
