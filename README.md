# VitaScheduler gym pilot

## Prepare the test project

1. Apply the repository migrations to a disposable or staging Supabase project. In its SQL Editor, run this preflight before creating test accounts. Expect three rows and four true checks.

   ```sql
   SELECT version
   FROM supabase_migrations.schema_migrations
   WHERE version IN ('20261107050804', '20261107050900', '20261107050901')
   ORDER BY version;

   SELECT
     (SELECT count(*) = 3 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'profiles'
       AND column_name IN ('breakfast_time', 'lunch_time', 'dinner_time')) AS meal_times,
     to_regclass('vitascheduler_private.pilot_events') IS NOT NULL AS pilot_events,
     to_regprocedure('public.save_onboarding_item(uuid,jsonb,time,smallint[],boolean)') IS NOT NULL AS atomic_save,
     to_regprocedure('public.complete_onboarding()') IS NOT NULL
       AND NOT has_column_privilege('authenticated', 'public.profiles', 'onboarding_completed', 'UPDATE')
       AS guarded_completion;
   ```

2. Register separate opaque invitation codes in that project. Register each code before sharing its URL. An unregistered pair follows regular onboarding. Use the QA links for test signups.

   ```sql
   INSERT INTO vitascheduler_private.pilot_invitations (ref, campaign, cohort)
   VALUES
     ('VT-001', 'gym_nov6', 'gym_outreach'),
     ('OBS-001', 'observed_nov6', 'observed_tester'),
     ('QA-001', 'qa_nov6', 'qa'),
     ('QA-002', 'qa_nov6', 'qa')
   ON CONFLICT (ref, campaign) DO NOTHING;
   ```

3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` to the test project's URL and public anon key. Run `npm ci` and `npm run dev`, then open the printed local URL. For phone checks, use an HTTPS preview pointed at the same test project and allow that origin in the project's Auth redirect settings.

## Verify the flow

1. In a fresh browser profile, open `/?ref=QA-001&campaign=qa_nov6`. On a phone-width viewport, find **Set up my routine** near the top. Tap it, create an account, and confirm the email if prompted. Use **Yourself** and **Skip meal times**. Refresh on **Set up your supplement routine**. The page should resume there, with **Finish setup** disabled until a usable schedule exists.
2. Enter a fictional supplement name and select **Use custom name**. Change the time and confirm the days. To interrupt the save, open Chrome DevTools, go to **Network**, and set throttling to **Offline**. Click **Save supplement and schedule** and wait for the error. Restore **No throttling** and click the same button again. Expect one item in the cabinet. Refresh before finishing and confirm it still appears once with the chosen time and days. Tap **Finish setup** and confirm that Today shows the dose, or its next occurrence if today is off. Log a dose for today if scheduled.
3. Open the app at its base URL in a separate browser profile. Sign into the first account and confirm the same routine and dose log. On a phone, repeat in the Home Screen installation without the invitation query parameters. Attribution should remain under the original QA code.
4. In another clean profile, start from `/?ref=QA-002&campaign=qa_nov6` with a second email. Save all three meal times and refresh. Search the catalog for **Vitamin D**, select a result, and save a schedule. Confirm that each account sees only its own cabinet and dose logs.
5. Reopen the app or log a dose with the first account on the following Pacific calendar day. Re-run the invitation report and check the matching next-day column.

To verify the backend guard on staging, run the following while QA-001 is still on the empty routine step. Copy its account UUID from the project's Auth Users list. The expected error is `USABLE_SCHEDULE_REQUIRED`. Run `ROLLBACK;` separately if the SQL Editor stops at the expected error.

```sql
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '<QA-001 account UUID>', true);
SELECT public.complete_onboarding();
ROLLBACK;
```

## Read the events

Paste [the invitation report](supabase/queries/pilot_invitation_report.sql) into the test project's SQL Editor. It shows each registered invite, its latest recorded step, known failures, confirmed signup and activation counts, and return or dose activity on the day after activation. The cohorts come from the invitation registry.

For the event sequence behind the QA rows, run:

```sql
SELECT i.ref, i.campaign, i.cohort, e.occurred_at, e.event, e.step, e.operation
FROM vitascheduler_private.pilot_invitations i
JOIN vitascheduler_private.pilot_visits v ON v.invitation_id = i.id
JOIN vitascheduler_private.pilot_events e ON e.visit_id = v.id OR e.user_id = v.user_id
WHERE i.cohort = 'qa' AND i.campaign = 'qa_nov6'
ORDER BY i.ref, e.occurred_at, e.id;
```

Supabase records signup after confirmation, and records meal, supplement, activation, and dose events in the transaction that saves each change. The report uses one foreground session marker per account per Pacific calendar day. Step views and known failures are deduplicated by step and operation. A dose marker is written once per saved dose-log row. Events carry fixed labels and opaque identifiers.
