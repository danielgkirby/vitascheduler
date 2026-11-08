// Smoke tests: the real app in a real browser, against a FAKE Supabase backend.
// Nothing touches a real database; every *.supabase.co request is answered here.
// The browser clock is frozen at Saturday 7 Nov 2026, 5:00 PM so results never depend on today's date.
//
//   npm run test:smoke                 (Playwright's Chromium)
//   PW_CHANNEL=chrome npm run test:smoke   (installed Google Chrome)
import { test, expect, type BrowserContext, type Page, type Route } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const env = { ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}), ...process.env };
const SUPABASE_URL = env.VITE_SUPABASE_URL ?? '';
const PROJECT_REF = SUPABASE_URL.match(/^https:\/\/([^.]+)\.supabase\.co/)?.[1];
const APP = env.E2E_BASE_URL ?? 'http://localhost:5199';

test.skip(!PROJECT_REF, 'Needs VITE_SUPABASE_URL in .env (only used to name the fake session; no requests reach it).');

const NOW = new Date(2026, 10, 7, 17, 0); // Saturday 7 Nov 2026, 5:00 PM local time
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const USER_ID = '00000000-0000-4000-8000-0000000000aa';
const user = {
  id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.test',
  email_confirmed_at: '2026-11-01T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-11-01T00:00:00Z',
};

function fakeSession() {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(NOW.getTime() / 1000) + 3600;
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER_ID, role: 'authenticated', aud: 'authenticated', exp })}.fake`;
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'fake', user };
}

type Schedule = { id: string; time: string; days?: number[] };
const med = (id: string, name: string, schedules: Schedule[], extra: Record<string, unknown> = {}) => ({
  id, name, category: 'supplement', dosage: '1 capsule', form: 'capsule', color: null, imprint: null, notes: null,
  pill_count: 30, refill_threshold: 7, created_at: '2026-11-01T00:00:00Z', catalog_key: null, intake: null, user_id: USER_ID,
  medication_schedules: schedules.map((s) => ({ id: s.id, medication_id: id, time_of_day: `${s.time}:00`, days_of_week: s.days ?? EVERY_DAY, with_food: false, is_active: true })),
  ...extra,
});

interface FakeState {
  profile: Record<string, unknown>;
  meds: ReturnType<typeof med>[];
  logs: Record<string, unknown>[];
  unexpected: string[];
}

/** Answers Supabase requests the way the real backend would, including the meal-time rules. */
async function useFakeBackend(context: BrowserContext, { onboarded, meds }: { onboarded: boolean; meds: ReturnType<typeof med>[] }) {
  const state: FakeState = {
    profile: {
      user_id: USER_ID, helping_for: onboarded ? 'self' : null, onboarding_completed: onboarded,
      breakfast_time: onboarded ? '07:30' : null, lunch_time: onboarded ? '12:00' : null, dinner_time: onboarded ? '18:30' : null,
      meal_times_skipped: false, schedule_preferences: null, weight_lbs: null, height_in: null, birth_date: null, wake_time: null, bedtime: null,
    },
    meds, logs: [], unexpected: [],
  };
  await context.route(/https:\/\/[^/]+\.supabase\.co\//, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const wantsOne = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const rows = (list: unknown[]) => (wantsOne ? (list.length ? json(list[0]) : json({ code: 'PGRST116', message: 'no rows' }, 406)) : json(list));
    const body = () => (req.postData() ? req.postDataJSON() : {});
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (url.pathname === '/auth/v1/user') return json(user);
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const fn = url.pathname.split('/').pop();
      if (fn === 'save_onboarding_meals') {
        // Same rules as public.save_onboarding_meals (migration 20261107233500)
        const { p_breakfast: b = null, p_lunch: l = null, p_dinner: d = null } = body();
        if (b === null && l === null && d === null) state.profile.meal_times_skipped = true;
        else Object.assign(state.profile, { breakfast_time: b, lunch_time: l, dinner_time: d, meal_times_skipped: false });
        return route.fulfill({ status: 204 });
      }
      if (fn === 'get_pilot_cohort') return json(null);
      return route.fulfill({ status: 204 }); // analytics and other RPCs
    }
    const table = url.pathname.replace('/rest/v1/', '');
    const id = (url.searchParams.get('id') ?? '').replace(/^eq\./, '');
    if (table === 'profiles') {
      if (method === 'GET') return rows([state.profile]);
      Object.assign(state.profile, body());
      return wantsOne ? json(state.profile) : json([state.profile], 201);
    }
    if (table === 'medications') {
      const matching = id ? state.meds.filter((m) => m.id === id) : state.meds;
      if (method === 'GET') return rows(matching);
      if (method === 'PATCH') { matching.forEach((m) => Object.assign(m, body())); return route.fulfill({ status: 204 }); }
      return json([], 201);
    }
    if (table === 'dose_logs') {
      if (method === 'GET') return rows(state.logs);
      if (method === 'POST') {
        const items = ([] as Record<string, unknown>[]).concat(body());
        const created: Record<string, unknown>[] = items.map((item, n) => ({ id: `log-${state.logs.length + n}`, logged_at: NOW.toISOString(), ...item }));
        state.logs = state.logs.filter((l) => !created.some((c) => c.schedule_id === l.schedule_id && c.log_date === l.log_date)).concat(created);
        return wantsOne ? json(created[0], 201) : json(created, 201);
      }
      return route.fulfill({ status: 204 });
    }
    if (['reference_items', 'timing_guidance', 'interaction_pairs', 'recommendation_goals', 'billing_plans', 'purchases', 'intelligence_catalog'].includes(table)) return rows([]);
    state.unexpected.push(`${method} ${url.pathname}`);
    return rows([]);
  });
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [`sb-${PROJECT_REF}-auth-token`, JSON.stringify(fakeSession())]);
  return state;
}

async function openApp(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: NOW });
  await page.goto(APP);
  return errors;
}

const dayButton = (page: Page, day: string) => page.getByRole('group', { name: 'Choose a day' }).getByRole('button', { name: day, exact: true });

test.describe('returning user, Today screen', () => {
  const MEDS = [
    med('m1', 'Vitamin D', [{ id: 's1', time: '08:00' }]),
    med('m2', 'Iron', [{ id: 's2', time: '12:00' }], { pill_count: 5 }),
    med('m3', 'Magnesium', [{ id: 's3', time: '21:00', days: [1, 3, 5] }]), // Mon/Wed/Fri: not today
  ];

  for (const [label, viewport] of [['phone', { width: 375, height: 812 }], ['desktop', { width: 1280, height: 900 }]] as const) {
    test(`shows today's doses and logs one (${label})`, async ({ browser }) => {
      const context = await browser.newContext({ viewport });
      const state = await useFakeBackend(context, { onboarded: true, meds: structuredClone(MEDS) });
      const page = await context.newPage();
      const errors = await openApp(page);

      await expect(page.getByRole('heading', { name: 'Saturday, November 7' })).toBeVisible();
      await expect(page.getByText('Vitamin D').first()).toBeVisible();
      await expect(page.getByText('5 pills left')).toBeVisible(); // refill alert
      await expect(page.getByText('Magnesium')).toHaveCount(0); // not scheduled on Saturdays

      await page.getByRole('checkbox', { name: 'Mark Vitamin D as taken' }).click();
      await expect(page.getByText('1 of 2 doses logged · 1 taken')).toBeVisible();
      expect(state.logs).toMatchObject([{ schedule_id: 's1', log_date: '2026-11-07', status: 'taken' }]);

      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
      expect(state.unexpected).toEqual([]);
      await context.close();
    });
  }

  test('Sunday button opens tomorrow, with doses upcoming (not missed)', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await useFakeBackend(context, { onboarded: true, meds: [med('m1', 'Vitamin D2', [{ id: 's1', time: '13:32' }])] });
    const page = await context.newPage();
    await openApp(page);

    await dayButton(page, 'Sunday').click();
    await expect(page.getByRole('heading', { name: 'Sunday, November 8' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Upcoming' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Missed' })).toHaveCount(0);

    await dayButton(page, 'Monday').click(); // earlier this week: unlogged = missed
    await expect(page.getByRole('heading', { name: 'Monday, November 2' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Missed' })).toBeVisible();
    await context.close();
  });

  test('a medication added today: earlier days are empty (not missed) and faded', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const addedToday = new Date(2026, 10, 7, 15, 0).toISOString(); // Saturday 3 PM
    await useFakeBackend(context, { onboarded: true, meds: [med('m1', 'Vitamin D2', [{ id: 's1', time: '08:00' }], { created_at: addedToday })] });
    const page = await context.newPage();
    const errors = await openApp(page);

    // Mon-Fri were before it was added: faded. Saturday (today) and Sunday have a dose: not faded.
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      await expect(dayButton(page, day)).toHaveAttribute('title', 'Nothing scheduled this day');
    }
    for (const day of ['Saturday', 'Sunday']) await expect(dayButton(page, day)).not.toHaveAttribute('title', /.+/);

    await dayButton(page, 'Monday').click();
    await expect(page.getByRole('heading', { name: 'Monday, November 2' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Missed' })).toHaveCount(0);
    await expect(page.getByText('Nothing scheduled this day')).toBeVisible();

    await dayButton(page, 'Saturday').click();
    await expect(page.getByRole('checkbox', { name: 'Mark Vitamin D2 as taken' })).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  });

  test('Add to calendar downloads reminders without medication names', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    await useFakeBackend(context, { onboarded: true, meds: structuredClone(MEDS) });
    const page = await context.newPage();
    await openApp(page);

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add to calendar' }).click()]);
    expect(download.suggestedFilename()).toBe('vitascheduler-dose-reminders.ics');
    const ics = readFileSync((await download.path())!, 'utf8');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics).not.toMatch(/Vitamin D|Iron|Magnesium/);
    await context.close();
  });
});

test.describe('navigation', () => {
  for (const [label, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 900 }]] as const) {
    test(`the Search tab (formerly Identify) opens the reference search (${label})`, async ({ browser }) => {
      const context = await browser.newContext({ viewport });
      await useFakeBackend(context, { onboarded: true, meds: [] });
      const page = await context.newPage();
      const errors = await openApp(page);

      await expect(page.getByRole('button', { name: 'Identify', exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: 'Search', exact: true }).first().click();
      await expect(page.getByRole('heading', { level: 1, name: 'Search' })).toBeVisible();
      await expect(page.getByRole('searchbox', { name: 'Search the reference library' })).toBeVisible();
      expect(errors).toEqual([]);
      await context.close();
    });
  }
});

test.describe('profile', () => {
  test('birthday: rejects over 100 and the future, saves a real one and shows the age', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const state = await useFakeBackend(context, { onboarded: true, meds: [] });
    const page = await context.newPage();
    const errors = await openApp(page);

    await page.getByRole('button', { name: 'User Profile' }).click();
    await page.getByRole('button', { name: 'Add' }).first().click(); // Birthday is the first row
    const dialog = page.getByRole('dialog', { name: 'Birthday' });
    await expect(dialog).toBeVisible();
    const input = dialog.getByLabel('Birthday');
    await expect(input).toHaveAttribute('max', '2026-11-07');
    await expect(input).toHaveAttribute('min', '1925-11-08');

    await input.fill('1920-05-01'); // 106 years old
    await dialog.getByRole('button', { name: 'Save birthday' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(/up to 100/);

    await input.fill('2027-01-01');
    await dialog.getByRole('button', { name: 'Save birthday' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(/future/);
    expect(state.profile.birth_date).toBeNull(); // nothing saved yet

    await input.fill('2004-03-15');
    await expect(dialog.getByText("You're 22 years old.")).toBeVisible();
    await dialog.getByRole('button', { name: 'Save birthday' }).click();
    await expect(page.getByText('22 years old · Mar 15, 2004')).toBeVisible();
    expect(state.profile.birth_date).toBe('2004-03-15');
    expect(errors).toEqual([]);
    await context.close();
  });
});

test.describe('new user, onboarding', () => {
  test('picking "None" for breakfast moves on to adding medications', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const state = await useFakeBackend(context, { onboarded: false, meds: [] });
    const page = await context.newPage();
    const errors = await openApp(page);

    // The fake profile already exists (who-step answered), so onboarding opens on the meal step.
    await expect(page.getByRole('heading', { name: 'When do you eat?' })).toBeVisible();
    await page.getByLabel('Breakfast time').selectOption({ label: 'None' });
    await page.getByLabel('Lunch time').selectOption({ index: 3 });
    await page.getByLabel('Dinner time').selectOption({ index: 3 });
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Add your medications' })).toBeVisible();
    await expect(page.getByPlaceholder(/search medications/i)).toBeVisible();
    expect(state.profile).toMatchObject({ breakfast_time: null, meal_times_skipped: false });
    expect(state.profile.lunch_time).not.toBeNull();
    expect(errors).toEqual([]);
    await context.close();
  });
});
