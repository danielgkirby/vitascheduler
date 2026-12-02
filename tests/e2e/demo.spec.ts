import { expect, test } from '@playwright/test';

const APP = process.env.E2E_BASE_URL ?? 'http://localhost:5199';

for (const viewport of [{ width: 1280, height: 1000 }, { width: 390, height: 844 }]) {
  test(`public demo is isolated, interactive, and resettable at ${viewport.width}px`, async ({ browser }, testInfo) => {
    const context = await browser.newContext({ viewport, timezoneId: 'America/Los_Angeles' });
    const page = await context.newPage();
    const errors: string[] = [];
    const backendRequests: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (/\/auth\/v1|\/rest\/v1|\/functions\/v1|groq\.com|stripe\.com|AuthenticatedApp|\/src\/lib\/(supabase|api|pilot)\.ts/.test(request.url())) backendRequests.push(request.url());
    });
    await context.route(/supabase\.co|groq\.com|stripe\.com/, (route) => route.abort());
    await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ contentType: 'text/css', body: '' }));
    await context.addInitScript(() => {
      localStorage.setItem('sb-demo-test-auth-token', 'existing-account-sentinel');
      sessionStorage.setItem('vitascheduler.pilot.visit', 'existing-visit-sentinel');
    });
    await page.clock.install({ time: new Date('2026-12-01T20:30:00Z') });
    await page.goto(`${APP}/?demo=1`);
    await expect(page.getByText('Interactive demo - fictional data', { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Tuesday, December 1' })).toBeVisible();
    await expect(page.getByText('1 of 3 doses logged', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /Turn on reminders|Add to calendar|Print/ })).toHaveCount(0);
    if (process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY) {
      await expect(page.getByRole('link', { name: 'Back to app' })).toHaveAttribute('href', '/');
    } else {
      await expect(page.getByRole('link', { name: 'View project' })).toHaveAttribute('href', 'https://github.com/danielgkirby/vitascheduler');
    }
    await page.screenshot({ path: testInfo.outputPath(`demo-today-${viewport.width}.png`), fullPage: true, animations: 'disabled' });

    const midday = page.getByRole('checkbox', { name: 'Mark Midday Mineral (sample) as taken', exact: true });
    await midday.check();
    await expect(page.getByText('2 of 3 doses logged', { exact: false })).toBeVisible();
    await expect(page.getByText('3 pills left', { exact: true })).toBeVisible();
    await midday.uncheck();
    await expect(page.getByText('1 of 3 doses logged', { exact: false })).toBeVisible();
    await expect(page.getByText('4 pills left', { exact: true })).toBeVisible();
    await page.getByRole('region', { name: 'Due now', exact: true }).getByRole('button', { name: 'Postpone', exact: true }).click();
    await expect(page.getByText('Postponed', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();

    const navigation = page.getByRole('navigation', { name: 'Demo views' });
    await navigation.getByRole('button', { name: 'My Cabinet', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'My Cabinet', exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`demo-cabinet-${viewport.width}.png`), fullPage: true, animations: 'disabled' });
    await page.getByRole('searchbox', { name: 'Search your cabinet' }).fill('Evening');
    await expect(page.getByText('Sunrise Blend (sample)', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Evening Blend (sample)', { exact: true })).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search your cabinet' }).fill('');
    await page.getByRole('group', { name: 'Filter by type' }).getByRole('button', { name: 'Vitamin', exact: true }).click();
    await expect(page.getByText('Evening Blend (sample)', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Sunrise Blend (sample)', { exact: true })).toBeVisible();

    await navigation.getByRole('button', { name: 'Weekly view', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Week summary' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`demo-week-${viewport.width}.png`), fullPage: true, animations: 'disabled' });
    await page.getByRole('button', { name: 'Next week', exact: true }).click();
    await expect(page.getByRole('button', { name: 'This week', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'This week', exact: true }).click();
    await expect(page.getByRole('button', { name: 'This week', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Reset demo', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Tuesday, December 1' })).toBeVisible();
    await expect(midday).not.toBeChecked();
    await midday.check();
    expect(await page.evaluate(() => localStorage.getItem('sb-demo-test-auth-token'))).toBe('existing-account-sentinel');
    expect(await page.evaluate(() => sessionStorage.getItem('vitascheduler.pilot.visit'))).toBe('existing-visit-sentinel');
    await page.reload();
    await expect(midday).not.toBeChecked();
    await expect(page.getByText('1 of 3 doses logged', { exact: false })).toBeVisible();
    await expect(page.getByText('4 pills left', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('sb-demo-test-auth-token'))).toBe('existing-account-sentinel');
    expect(await page.evaluate(() => sessionStorage.getItem('vitascheduler.pilot.visit'))).toBe('existing-visit-sentinel');
    expect(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((registrations) => registrations.length))).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(backendRequests).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();
  });
}

test('welcome screen offers the public demo', async ({ page }) => {
  test.skip(!process.env.VITE_SUPABASE_URL, 'The normal welcome screen needs browser backend configuration.');
  await page.route(/https:\/\/[^/]+\.supabase\.co\//, (route) => route.fulfill({ json: null }));
  await page.goto(APP);
  await page.getByRole('link', { name: 'Explore demo - no account needed' }).click();
  await expect(page).toHaveURL(/\?demo=1$/);
  await expect(page.getByText('Interactive demo - fictional data', { exact: true })).toBeVisible({ timeout: 15000 });
});


test('unconfigured home opens the sample demo without a backend', async ({ page }) => {
  test.skip(Boolean(process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY), 'Requires a frontend without backend configuration.');
  const backendRequests: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    if (/supabase\.co|\/auth\/v1|\/rest\/v1|\/functions\/v1|AuthenticatedApp/.test(request.url())) backendRequests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(APP);
  await expect(page.getByText('Interactive demo - fictional data', { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('link', { name: 'View project' })).toBeVisible();
  expect(backendRequests).toEqual([]);
  expect(errors).toEqual([]);
});
