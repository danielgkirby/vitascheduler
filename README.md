# VitaScheduler

A medication and supplement organizer built with React, TypeScript, and a Supabase-compatible backend. VitaScheduler brings a person's cabinet, daily routine, dose history, and reminders into one responsive web app, with an iPhone wrapper built using Capacitor.

[Live app](https://vitascheduler.vercel.app) | [Sample demo](#explore-the-demo) | [Engineering case study](https://danielgkirby.github.io/projects/vitascheduler.html) | [Original team repository](https://github.com/ScottSorgent/vitascheduler) | [Operations and validation notes](docs/OPERATIONS.md)

Built collaboratively during a November 2026 hackathon. This is [@danielgkirby](https://github.com/danielgkirby)'s personal fork of the team project.

## Explore the demo

This fork includes a public demo at `/?demo=1`. Choose **Explore demo - no account needed** from the welcome screen, or open that URL on a deployment of this fork.

Try marking and undoing a sample dose, postponing it, filtering the cabinet, and browsing different weeks. **Reset demo** restores the original routine. Products and amounts are fictional; the demo does not provide medical recommendations.

The sample routine runs entirely in memory. It does not initialize authentication, access account records, call backend or AI services, request notification permissions, or save changes. Refreshing starts a fresh sample routine, and existing sign-in storage is left untouched.

For a backend-free local preview, run `npm ci` and `npm run dev`, then open **http://localhost:5173/?demo=1** (or use the port Vite prints). No `.env` file or account is needed for this mode. When backend settings are missing, the default local homepage also opens the demo automatically.

![The demo daily schedule with fictional products, completion progress, and a refill alert.](docs/images/demo-today-desktop.png)

<details>
<summary>See the cabinet, weekly view, and phone layout</summary>

### Sample cabinet

![The sample cabinet with searchable products and category filters.](docs/images/demo-cabinet-desktop.png)

### Weekly schedule

![The sample weekly schedule showing recorded and upcoming doses.](docs/images/demo-week-desktop.png)

### Phone layout

<img src="docs/images/demo-today-mobile.png" alt="The interactive demo daily schedule on a phone." width="390" />

</details>

## Features

- **Daily and weekly schedules:** organize doses by time of day and record taken, missed, or postponed doses.
- **A personal cabinet:** manage medications and supplements, track remaining inventory, and surface refill alerts.
- **Product search and review:** find items by name or barcode, then review a matching product and label before saving.
- **Source-based scheduling:** review official information, confirm personal directions, and generate a schedule around timing constraints and meal preferences.
- **Reminders:** use browser reminders while the app is open or local notifications through the Capacitor iPhone app.
- **Calendar and sharing tools:** export scheduled doses and share a routine.

Official-source lookup and AI extraction require the corresponding backend functions and provider configuration. Manual entry remains available when those integrations cannot supply usable information.

## My contributions

My work on the team project includes:

- **Official-information pipeline and scheduling:** added source retrieval, evidence validation, shared AI extraction caching, a deterministic scheduling solver, and supporting tests. [Implementation](https://github.com/danielgkirby/vitascheduler/commit/365b35412d333911401982b3d90821c1742a985d)
- **Barcode lookup and live search suggestions:** improved product identity lookup and integrated name suggestions into the medication and onboarding forms. [Implementation](https://github.com/danielgkirby/vitascheduler/commit/396b59f760bf848fb33c7c74d6fb63335811f72c)
- **AI extraction improvements:** refined provider parsing and the presentation of medication descriptions. [Implementation](https://github.com/danielgkirby/vitascheduler/commit/70c2eefae00929469f04a3c80e2e9400b6f1fe3e)
- **Responsive dialog behavior:** improved medication dialogs with a single bounded scroll container and browser layout coverage. [Implementation](https://github.com/danielgkirby/vitascheduler/commit/9c4bc677697d17c6f5a7c87fcb1c2c3b9a253fbc)

The application is shared team work. See the [contributor history](https://github.com/danielgkirby/vitascheduler/graphs/contributors) for the complete project history.

## Technology

| Area | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lucide |
| Backend | Bolt Database with Supabase-compatible PostgreSQL, authentication, Data API, and server functions |
| Product information | RxNorm/RxTerms, DailyMed, NIH ODS, NIH DSLD, and barcode lookup providers |
| Extraction and validation | Server-side Groq adapter, Zod schemas, evidence validation, and a shared source cache |
| Mobile | Capacitor, iOS, and local notifications |
| Verification | Vitest, Playwright, browser-secret checks, and a two-account row-level security verification script |

## How scheduling works

1. **Identify an item.** Search by name, look up a barcode, or enter an item manually. Product matches and label details require review.
2. **Review available evidence.** The authenticated backend retrieves public source information. AI extraction results pass schema and evidence validation before they can supply supported timing rules.
3. **Confirm personal directions.** The user confirms dose, frequency, weekdays, and any fixed times. The deterministic solver combines those directions with supported constraints and existing schedules.
4. **Follow and record the routine.** Saved schedules drive the daily view, reminders, and dose logs.

General nutrient factsheets are distinguished from product-specific directions. Personal medication lists, doses, and account records are excluded from the shared extraction cache and AI prompts. Missing or rejected evidence is shown as incomplete; it is not treated as proof that a combination is safe.

The reusable source, validation, cache, and scheduling modules live in [`supabase/functions/_shared/intelligence`](supabase/functions/_shared/intelligence).

## Run locally

### Prerequisites

The public demo needs only Node.js and npm. Backend configuration below is required for the signed-in application.

- Node.js **22.23 or newer** and npm.
- Git.
- An authorized, compatible backend with the application's schema and Auth settings. The frontend needs its public URL and anon key; these credentials are not included in the repository.

### Start the frontend

```sh
git clone https://github.com/danielgkirby/vitascheduler.git
cd vitascheduler
npm ci
cp .env.example .env
```

Set the following values in `.env`:

```dotenv
VITE_SUPABASE_URL=<your-authorized-backend-url>
VITE_SUPABASE_ANON_KEY=<your-public-anon-key>
VITE_ENABLE_BOTTLE_SCAN=false
```

Then start Vite and open the local address printed in the terminal:

```sh
npm run dev
```

On Windows PowerShell, if `npm` is blocked by the `npm.ps1` execution-policy error, use `npm.cmd` instead (for example, `npm.cmd ci` and `npm.cmd run dev`). If Vite cannot be found, restore development dependencies with `npm.cmd ci --include=dev`. Stop running Vite/preview processes before reinstalling dependencies so Windows can replace their executable files.

Without backend settings, the default page opens the sample demo. Add the public URL and anon key to `.env` and restart Vite to use sign-in and the connected application.

`VITE_ENABLE_BOTTLE_SCAN` controls the experimental local OCR/native barcode intake path. It is disabled by default.

### Backend configuration

Server functions use the settings listed in [`.env.server.example`](.env.server.example), including `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `AI_MODEL`, and exact frontend origins in `APP_ORIGINS`. These belong in the server-function environment. Only the public URL and anon key belong in the browser's `VITE_` configuration.

The team backend uses Bolt's Supabase-compatible services. Review the [activation and environment notes](docs/OPERATIONS.md#environment-and-pending-activation) before deploying functions or applying SQL to a shared project. The migration history includes a duplicate `20261108000000` version that needs reconciliation before a fresh replay; starting the frontend does not resolve database setup.

## Development and verification

Run the local code checks from the repository root:

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run check:browser-secrets
```

The secret check inspects the production build, so run it after `npm run build`.

| Command | Purpose and requirements |
| --- | --- |
| `npm run test:e2e -- tests/e2e/demo.spec.ts` | Check demo interactions, session isolation, reset behavior, and desktop/phone layouts. The welcome-entry check also needs frontend backend configuration. |
| `npm run test:watch` | Run unit tests in watch mode. |
| `npm run preview` | Serve the production frontend build locally. |
| `npm run test:smoke` | Exercise the app in Playwright against a fake Supabase backend. Requires browser configuration in `.env` and an installed Playwright browser. |
| `npm run test:e2e` | Run browser specifications. Some fixtures need extra configuration, and the live intelligence flow requires explicit opt-in and dedicated test accounts. |
| `npm run verify:rls` | Create synthetic records in two dedicated test accounts and verify access isolation. Requires `.env` and `.env.rls-test.local`; this is a database-writing check. |
| `npm run preload:intelligence` | Populate the shared source/extraction cache after backend activation. Requires server credentials and can make provider calls and database writes. |

Install the default browser for local smoke tests with:

```sh
npx playwright install chromium
npm run test:smoke
```

Tests cover scheduling constraints, source adapters, evidence validation, cache invalidation, provider boundaries, notifications, authentication helpers, and browser workflows. Solver fixtures use synthetic rules, not medical recommendations. Mocked tests and skipped live tests do not establish that a deployed integration is working; see the [verification record](docs/OPERATIONS.md#verification-record-and-limitations) and [test setup](docs/OPERATIONS.md#development-and-checks) for the recorded scope and prerequisites.

The [December 2, 2026 portfolio verification snapshot](docs/PORTFOLIO_VERIFICATION.md) records the current local checks separately from earlier operational notes.

## iPhone development

On macOS with Xcode 26 or newer, configure the frontend environment and run:

```sh
npm run build:ios
npm run ios:open
```

`build:ios` builds the web app and synchronizes it into the Xcode project. Re-run it after web changes. Device signing, notification permissions, and link behavior need separate testing before distribution. See the [iPhone setup guide](docs/OPERATIONS.md#iphone-app-with-capacitor).

## Current limitations

- This is a hackathon prototype. Source-based timing and interaction coverage are incomplete, and the app is not a substitute for a clinician or pharmacist reviewing a routine.
- Medication doses and personal directions require explicit user confirmation. Barcode matches and OCR output identify candidates rather than establish directions.
- Browser reminders require the page to remain open. The iPhone app queues up to 60 alerts over the next seven calendar days and refreshes them when the app opens or returns to the foreground.
- Some cabinet and schedule saves span multiple Data API requests. A network failure can leave partial changes; refresh and review before retrying.
- Official-source availability, AI provider limits, and backend deployment state affect lookup and extraction. Manual entry remains the fallback.

## Technical and operational documentation

The [operations guide](docs/OPERATIONS.md) preserves the team's detailed instructions and dated validation notes:

- [Pilot setup and QA](docs/OPERATIONS.md#prepare-the-test-project)
- [Source retrieval and evidence validation](docs/OPERATIONS.md#sources-and-extraction)
- [Shared cache and preload](docs/OPERATIONS.md#shared-cache-and-preload)
- [Paywall configuration for testing](docs/OPERATIONS.md#disable-paywalls-for-testing-and-demos)
- [Product review and extraction diagnostics](docs/OPERATIONS.md#product-review-label-extraction-and-scheduling)

## Team and credits

Created by [@ScottSorgent](https://github.com/ScottSorgent), [@trkommoju](https://github.com/trkommoju), [@danielgkirby](https://github.com/danielgkirby), [@gp-rooney](https://github.com/gp-rooney), and [@lobstuhh](https://github.com/lobstuhh).

The [original team repository](https://github.com/ScottSorgent/vitascheduler) contains the collaborative project. This fork presents my contributions alongside that shared work.
