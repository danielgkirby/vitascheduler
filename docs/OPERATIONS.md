# Operations and validation notes

This guide covers backend activation, pilot testing, iPhone packaging, and the team's dated validation records. See the [project README](../README.md) for an overview, setup, and contributor information.

Run commands from the repository root. Deployment and verification notes below describe their recorded implementation stages; confirm the current backend state before applying changes. The migration history contains two files with the `20261108000000` version, so review the target database's applied history before attempting a fresh migration replay. Do not rename an already-applied migration without an agreed reconciliation plan.

## Disable paywalls for testing and demos

Apply `supabase/migrations/20261108000000_add_paywall_switch.sql` to the app's Supabase database and deploy the frontend changes. The migration starts with paywalls **disabled** for all signed-in users: weekly view, recommendations, and unlimited cabinet items are available. Existing purchases, checkout code, and ownership protections remain intact. Billing pages still show actual purchases.

After applying the migration, use the Supabase SQL Editor to change the switch:

```sql
-- Open access for testing and demos:
UPDATE public.app_settings SET paywalls_enabled = false WHERE id = true;

-- Restore normal paid access when ready:
UPDATE public.app_settings SET paywalls_enabled = true WHERE id = true;
```

Run only the statement for the mode you want. Refresh the app after changing it. No environment variable or frontend rebuild is needed for subsequent switches. Only database administrators can change this setting; signed-in users can read it. Restoring paywalls preserves existing items, including cabinets above the free limit, but blocks further additions for free accounts at the limit.

## iPhone app with Capacitor

Capacitor packages the existing Vite web app inside an iOS app. The React screens stay in `src/`; `ios/` is the Xcode project. The older, untracked `mobile/` Expo experiment is separate from this setup.

### First run

1. Install Node.js 22 or newer and Xcode 26 or newer. Open Xcode once and complete its first-run setup.
2. In the repository root, run `npm ci`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` for the Supabase project you intend to test. These are embedded into the web bundle, so use a public anon key and never a service-role key.
3. Run `npm run build:ios`. This builds the web app into `dist/` and copies that build into `ios/`. Run it again after each web-code change you want to see in the iPhone app.
4. Run `npm run ios:open`. In Xcode, select an iPhone simulator, then press the Play button. For a physical iPhone, connect and trust the phone, choose it as the run destination, and select your Apple development team under **Signing & Capabilities** before pressing Play.

The initial bundle identifier is `com.grantrooney.vitascheduler` in `capacitor.config.ts` and the Xcode project. Confirm the final identifier before creating the App Store Connect app record or distributing through TestFlight.

The iPhone app schedules local dose notifications for the next seven calendar days. After a person saves a schedule, iOS asks for notification permission. Alerts use a generic preview and can fire while the app is closed or offline. The app refreshes the next 60 alerts when it opens, returns to the foreground, or a dose or schedule changes. If permission is denied, enable notifications for VitaScheduler in iPhone Settings. Browser reminders still use the in-app banner and sound and require the page to stay open. Test sign-in, email confirmation, scanning, billing, and notifications on a real device before distributing a beta; confirmation and checkout links may return to the web app instead of the installed app. TestFlight also requires an Apple Developer account, app signing, and an uploaded iOS build.

## Prepare the test project

1. Apply the repository migrations to a disposable or staging Supabase project. In its SQL Editor, run this preflight before creating test accounts. Expect four rows and four true checks.

   ```sql
   SELECT version
   FROM supabase_migrations.schema_migrations
   WHERE version IN ('20261107050804', '20261107050900', '20261107050901', '20261107090500')
   ORDER BY version;

   SELECT
     (SELECT count(*) = 3 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'profiles'
       AND column_name IN ('breakfast_time', 'lunch_time', 'dinner_time')) AS meal_times,
     to_regclass('vitascheduler_private.pilot_events') IS NOT NULL AS pilot_events,
     to_regprocedure('public.save_onboarding_item(uuid,jsonb,time,smallint[],boolean)') IS NOT NULL AS atomic_save,
     to_regprocedure('public.complete_onboarding()') IS NOT NULL
       AND NOT has_column_privilege('authenticated', 'public.profiles', 'onboarding_completed', 'UPDATE')
       AND NOT has_column_privilege('authenticated', 'public.profiles', 'onboarding_completed', 'INSERT')
       AS guarded_completion;
   ```

   When upgrading a staging database that already has the pilot migrations, apply all pending migrations and their history entries in one transaction. In particular, `20261107034900` grants table-wide profile writes and must commit together with `20261107090500`, which restores column-level permissions. Confirm the project reference and existing migration history before applying the batch.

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

Paste [the invitation report](../supabase/queries/pilot_invitation_report.sql) into the test project's SQL Editor. It shows each registered invite, its latest recorded step, known failures, confirmed signup and activation counts, and return or dose activity on the day after activation. The cohorts come from the invitation registry.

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

## Main app and medication intelligence

React, TypeScript, and Vite medication organizer using the existing **Bolt Database** and its Supabase-compatible authentication, Data API, and server functions. Keep this database in Bolt. The existing three-item free-plan trigger and ownership policies remain in place.

## Workflow and architecture

`ProductSearch` combines RxNorm products, a curated nutrient catalog, specific DSLD label IDs, and manual entry in the existing medication editor and onboarding flow. Medication autocomplete waits 350 ms and three characters, aborts old requests, and ignores late responses. Selecting an exact strength/form opens a DailyMed label/manufacturer chooser; only selection starts full-source retrieval and extraction.

```text
Search / optional bottle identity → user selects exact product and source
  → authenticated medication-intelligence function → official-source retrieval
  → source hash / shared cache → server AI adapter → strict evidence validation
  → user confirms personal dose, frequency, weekdays, and fixed directions
  → deterministic local solver → existing schedules → reminders and dose logs
```

The reusable implementation is in `supabase/functions/_shared/intelligence/`: `sources.ts`, `schema.ts`, `provider.ts`, `validation.ts`, `pipeline.ts`, `store.ts`, and `scheduler.ts`. The on-demand function and preload script call the same `runPipeline`. Browser code imports only the shared schemas, source search, validation, explanations, and solver; privileged cache writes and AI calls stay on the server.

The solver preserves confirmed dose/frequency and fixed times, checks weekdays across the week boundary, meal intervals, source-supported separation, unavailable windows, and ingredient duplicates. It prefers three daily periods, can add others, and treats supported preferences as soft. Editing regenerates only the selected item; other schedules stay fixed. Unsatisfied hard rules return visible issues and no proposed times. Missing/rejected/stale guidance is identified as incomplete, never as evidence of safety. The app does not interpret free-text prescriptions: users must enter and confirm their required clocks.

Existing `medications → medication_schedules → dose_logs` ownership is retained. Removing an item uses the existing cascade relationships; regenerating its schedules soft-disables old rows to preserve dose history. The iPhone app schedules local notifications from these schedules and dose logs; the browser keeps its in-app reminder workflow.

## Sources and extraction

| Source | Use |
| --- | --- |
| [RxNav / RxNorm](https://lhncbc.nlm.nih.gov/RxNav/APIs/RxNormAPIs.html) | Exact product autocomplete, canonical name, ingredients, form, RxCUI and available NDCs |
| [DailyMed v2](https://dailymed.nlm.nih.gov/dailymed/app-support-web-services.cfm) | RxCUI-to-SET-ID selection and versioned SPL administration, indication, warning, and interaction sections |
| [NIH ODS API](https://ods.od.nih.gov/api/) | General nutrient factsheets; official HTML fallback if XML is unavailable or unrecognized |
| [NIH DSLD v9](https://api.ods.od.nih.gov/dsld/v9/) | Manufacturer directions and precautions for an explicitly selected label ID |
| [openFDA labeling identifiers](https://open.fda.gov/apis/drug/label/) | Optional scanned-NDC-to-RxCUI fallback; its administration prose is not consumed |
| [Groq structured outputs](https://console.groq.com/docs/structured-outputs) | Configurable server extraction adapter; no personal health records are sent |

ODS information is clearly marked **general** and cannot generate product food/timing directions. DSLD records contain manufacturer label statements, not an NIH endorsement. RxNorm and DailyMed identifiers are verified together; no arbitrary manufacturer's package is attached to a selected label.

The AI receives only public official sections and canonical product context. Strict JSON forbids dose, frequency, or schedule outputs. Every displayed medical fact must preserve a complete source paragraph, cite its section, and pass independent enum, wording, formulation, target, number, unit, interval, and direction checks. Short timing explanations use deterministic templates; medical purpose/warning prose stays quoted to avoid unverified paraphrases. Conditional, ambiguous, or unsupported instructions fail closed. Recognized omitted administration paragraphs also prevent a supported conversion. These conservative gates do not prove clinical completeness or replace an interaction knowledge base.

Validation failures get **one** correction retry. A second failure is cached as rejected; valid but unsupported conversions are marked insufficient evidence. Neither becomes an active scheduling rule. The UI shows the source and uncertainty and permits the user to enter their own confirmed directions. It never recommends stopping a medication or changing dose/frequency.

## Environment and pending activation

Use Node 22.23+ (the scripts use Node's TypeScript stripping and environment-file support), then `npm ci`. For local browser configuration copy `.env.example` to ignored `.env` and set:

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`: the **existing Bolt** public endpoint/key.
- `VITE_ENABLE_BOTTLE_SCAN=false`: optional experimental identity intake.

Configure these **only in the existing server-function environment**, using `.env.server.example` as the names reference:

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: existing Bolt server credentials.
- `AI_PROVIDER=groq`, `AI_MODEL`, `GROQ_API_KEY`.
- `APP_ORIGINS`: exact frontend origins, comma-separated; the example permits localhost only.

The example model `openai/gpt-oss-20b` supports strict JSON and is listed on Groq's [free-plan limits](https://console.groq.com/docs/rate-limits); provider availability and account quotas can change. The runtime reads `AI_MODEL`; changing providers requires another adapter. No live AI request has been verified for this implementation. Never prefix server secrets with `VITE_`, print them, or commit them. Private environment files and browser test artifacts are ignored.

**Created, not remotely applied:** `supabase/migrations/20261107030000_add_official_intelligence_cache.sql`. It adds:

- `intelligence_sources`, `intelligence_extractions`, `intelligence_catalog`, and server-only attempt/rate-limit tables.
- Authenticated read-only catalog access, server-only cache writes, and a service-only 12-requests/minute/user limiter.
- Private `medications.catalog_key`, `medications.intake`, and `profiles.schedule_preferences`, retaining their existing owner policies.
- Input validators and `NOT VALID` constraints that enforce new writes without scanning/rejecting historical rows during migration.

Activation requires an authorized operator to apply **only this additive file** through the existing Bolt workflow, configure server secrets/origins, and deploy `medication-intelligence` with its shared modules and pinned `deno.json` import map. No activation was performed here. Do not run a broad migration push, claim/link another database, or apply the previously discussed 50-item change. Until the columns exist the editor keeps manual entry available and marks official scheduling unavailable.

## Shared cache and preload

Catalog keys distinguish RxCUI + DailyMed SET ID, ODS nutrient, or DSLD label ID. Source snapshots retain raw public response, SHA-256, version, sections, and retrieval time. Extractions retain schema/prompt versions, provider/model, status/confidence, evidence, errors, and last successful update. Users' doses, accounts, routines, and medication lists never enter this shared cache or the AI prompt.

Validated entries are reused for 24 hours; the next request refreshes the official source and compares its hash. Unchanged content reuses the validated extraction. Changed content, schema, prompt, provider, or model triggers extraction again. A changed source's rejected result replaces the current pointer so obsolete rules do not remain active. Rejected/insufficient results have a five-minute negative cache. Browser scheduling refuses source rules older than 24 hours and requests reselection; there is no background refresh job.

After authorized activation, place server-only values in ignored `.env.server.local` or the operator environment and run:

```sh
npm run preload:intelligence
```

This explicitly writes public cache rows and can call the AI provider. It preloads four common nutrients plus exact levothyroxine and metformin tablet labels listed in `catalog.ts`, using precisely the on-demand pipeline. Each result prints its key/status, never raw source or secrets. Rejected/unavailable entries set a failing exit code. **Preload has not been run.**

## Development and checks

```sh
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run check:browser-secrets
npm run verify:rls
npm run test:e2e
```

Vitest uses synthetic rules for clinical-looking solver/validation fixtures; these are not actual medical recommendations. Tests cover debounce/abort/late results, normalization, DailyMed/ODS/DSLD adapters, evidence/schema rejection, cache/hash/version changes, correction retry, shared preload/on-demand behavior, solver constraints, saving fixed directions, duplicate ingredients, the cap message, server access boundaries, catalog policy definitions, and provider privacy. `check:browser-secrets` scans built artifacts for private variable names and locally configured secret/test-account values without printing values.

`verify:rls` reads ignored `.env.rls-test.local` containing `SUPABASE_TEST_USER_A_EMAIL`, `SUPABASE_TEST_USER_A_PASSWORD`, `SUPABASE_TEST_USER_B_EMAIL`, and `SUPABASE_TEST_USER_B_PASSWORD`, plus the public browser endpoint/key. Use two dedicated empty accounts. It creates disposable synthetic medication/schedule/log records, tests both directions of cross-user CRUD denial, owner-transfer denial, profiles and anonymous reads, and verifies the fourth free item returns `FREE_LIMIT_REACHED`. Cleanup targets only generated IDs. New catalog write-denial checks run only when those tables are accessible; otherwise the script explicitly reports them unverified. No administrative credentials or database claim are involved.

The Playwright happy path is `tests/e2e/intelligence.spec.ts`. After backend activation and a working AI/cache setup, install Chromium with `npx playwright install chromium`, set `E2E_BASE_URL` and `E2E_INTELLIGENCE_READY=true`, and run `npm run test:e2e`. It signs in, adds an exact drug and Vitamin D, requires validated official evidence and source links, generates schedules, logs one dose, checks account B cannot read the records, and cleans its synthetic rows. Complete onboarding for dedicated account A through the app, then remove its setup item before running the test. Tracing, video, and screenshots are off to avoid credential artifacts. Without the explicit prerequisites it reports **skipped**, never a live success.

## Verification record and limitations

Implementation checks on 2026-11-06 (local date): type checking, linting, **67 unit tests in 8 files**, production build, and browser secret scan passed. Playwright reported **1 skipped**. The build emitted a 520 kB chunk-size warning and harmless dependency comment-annotation warnings. Live normal-key two-account isolation and the unchanged three-item cap passed, with fixtures cleaned. Read-only public smoke checks retrieved the selected levothyroxine/metformin DailyMed labels, three substantive Vitamin D ODS sections, and two DSLD label-994 direction/precaution sections. ODS returned intermittent 403s; source failures remain explicit.

Remote migration history, exact deployed SQL definitions, the new cache grants/preferences/rate-limit RPC, Deno deployment/runtime behavior, live Groq extraction, preload results, and the full browser workflow are **not independently verified**. The browser test was skipped because the required backend/configuration is not active. No remote schema, function deployment, plan-limit change, or persistent medical fixture was made.

Current bounds: 3 MB/source response, 50,000 public source characters/model request, 12,000 output tokens, one retry, and 150,000 solver search visits. Long, conditional, multi-interval, asymmetric, or formulation-mixed paragraphs can be rejected instead of scheduled. Overnight routines, PRN/taper regimens, and varied per-day frequencies require manual timing review. Class ontology and ingredient synonym/nested-blend coverage are incomplete; no exhaustive interaction or total-dose assessment is claimed. The solver uses bounded deterministic preference search, not a proof of optimal convenience.

Bottle intake is disabled by default. With `VITE_ENABLE_BOTTLE_SCAN=true`, native `BarcodeDetector` is attempted before existing local Tesseract OCR through a `BottleReader` abstraction. OCR extracts identity/strength/form/NDC only, requires user confirmation, and never supplies guidance or frequency. Native barcode coverage and real bottle accuracy remain unverified; UPCs are not assumed to be NDCs. OCR may download worker/language assets, but no paid vision service or image upload was added.

The inherited medication/schedule save spans multiple Data API requests, so a network failure can leave a partial save; refresh and review before retrying. Inventory still changes by one unit per logged dose and does not parse the prescribed amount. iPhone alerts need notification permission and another app visit to refill the seven-day queue; a change made on another device cannot update an offline iPhone until this app opens. The 60-alert cap can shorten coverage for busy routines. Browser reminders require the page to remain open. These limitations are not clinical assurances.

### Product search and barcode lookup

Name suggestions search NIH DSLD and NLM RxTerms after 300 ms with at least three characters. Superseded requests are cancelled. Suggestions identify products; they do not supply dose or schedule instructions. Exact medication labels still require confirmation through the existing official-guidance workflow.

Barcode lookup uses the authenticated `medication-intelligence` function. Deploy the updated function to enable its `barcode` action:

```powershell
npx supabase functions deploy medication-intelligence --project-ref bhksfgpexygouqonaiib
```

The function checks NIH DSLD, explicit NDC package numbers, and Open Food Facts before falling back to UPCitemdb's free retail lookup. Retail titles are identity information only. UPCs are never truncated into NDCs. UPCitemdb requires no additional key for this trial endpoint, but has shared daily and per-minute quotas; failures leave manual entry available. Warm-instance and browser caches reduce repeat requests but do not guarantee availability or coverage. No migration is required. Existing function authentication, request limits, and allowed origins also apply to barcode lookup.

To check the fix, type `magn` and pause for suggestions, then scan or enter `756880058302`. Review the returned product before saving. Camera decoding on a physical iPhone/Android device still needs device testing. The retail provider's public lookup matched this UPC during investigation; the deployed authenticated barcode action has not been independently tested after these changes.

### Product review, label extraction, and scheduling

Barcode titles prefill separate name, strength, form, and package-count fields for review. Strength and package count never determine an administration dose or frequency. Exact DSLD identifiers survive barcode and name search results. In onboarding and the cabinet form, choose the bottle's matching label/manufacturer to retrieve its directions and run the existing evidence-validated AI extraction. Similar names are candidates, not confirmed product matches. General NIH ODS information is offered separately for common nutrients and is never used as product administration guidance.

The AI can propose a simple, explicit supplement label dose and daily frequency, with a complete paragraph citation. The validator independently checks the quoted dose/frequency; ranges, conditional directions, medication doses, and missing directions remain manual. Copying a proposal does not confirm it. Confirm your own dose, frequency, weekdays, and any fixed times, then generate a deterministic schedule. The stored intake includes those confirmed directions and the source hash; label information remains in the existing shared source/extraction cache. Prompt version 2 refreshes older extractions on the next retrieval. No database migration is needed.

Deploy the updated `medication-intelligence` function using the command above and deploy this frontend together. The function's `APP_ORIGINS` secret must include both `http://localhost:5173` and `https://vitascheduler.vercel.app` (comma-separated). Its Groq provider/model/key configuration must be active for AI extraction. An unavailable label or provider leaves manual entry available. Existing items are not silently rewritten; open them and review a source to add verified information.

Unit coverage includes identity parsing, generic-versus-specific reference matching, and direction evidence validation. A mocked browser workflow checks source review, explicit confirmation, schedule generation, and the save payload without database writes. Run it against a local Vite server with `PRODUCT_REVIEW_BASE_URL=http://127.0.0.1:5173 npx playwright test tests/e2e/product-review.spec.ts`; it uses installed Microsoft Edge. This fixture check does not independently verify deployed Groq extraction, remote cache writes, or real-device barcode decoding.

### AI extraction failure diagnostics

The Groq request retains a 12,000-token completion budget and uses `reasoning_effort=low` for GPT-OSS 20B/120B. Its compact JSON transport returns structured fact objects with source paragraph IDs instead of copying every paragraph into both display text and evidence. The server reconstructs the complete original paragraphs and then runs the same independent evidence, timing, qualification, and dose/frequency validation. Unknown IDs, strings in place of fact objects, and invented text are rejected. Strict schema output remains enabled; the stored/public extraction format stays unchanged.

Prompt version 3 invalidates earlier provider conversions on the next source retrieval, including cached failures. Deploy the updated function and select the source again to run this version. Provider errors now distinguish authentication, request/schema rejection, rate limiting, and explicit output truncation without returning provider bodies, generated reasoning, or credentials. The UI distinguishes a failed extraction from an insufficient-evidence result. Regression tests use mocked provider responses; live Groq success after this change is not independently verified.

The correction retry is skipped for provider rate limits, credentials, missing configuration, invalid request settings, and oversized sources. These failures still use the existing five-minute failure cache; a cached failure does not make another Groq request. Groq quota resets are separate from that application cache.

Prompt version 4 instructs the model to use one verbatim ingredient or class per interaction target (maximum 150 characters), with separate facts for distinct targets. A Groq target-length schema error produces a fixed correction hint without exposing the raw response or truncating ingredient names. Earlier failed prompt versions are refreshed on the next retrieval.

For a direct live diagnosis, put only `GROQ_API_KEY` and `AI_MODEL` in the gitignored `.env.server.local`, then explicitly run `node --experimental-strip-types scripts/diagnose-extraction.mts ods:VitaminC`. This retrieves the public source and makes one Groq request, with no database access or writes and no automatic retry. It reports provider status, rate-limit headers, redacted error text, and independent evidence-validation results. It never prints credentials or generated reasoning. Failed pipeline responses also retain the first schema error if a correction later hits a rate limit.

Prompt version 5 uses a narrower schema for general NIH ODS information: the AI chooses purpose/warning paragraph IDs only. The server restores full paragraphs as informational facts with no inferred interaction targets, severity, numeric rules, or product dose/frequency. Product-label extraction retains its separate timing/direction schema and independent validators. A direct live Vitamin C run returned HTTP 200, supported confidence, 16 evidence-validated facts, and no validation errors after this change; this diagnostic made no database writes. The diagnostic module is compatible with Node strip-only TypeScript execution.
