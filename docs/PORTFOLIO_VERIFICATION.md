# Portfolio verification — December 2, 2026

Checks reproduced locally while preparing Daniel Kirby’s engineering portfolio:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| `npm test` | 22 files and 194 tests passed. |
| `npm run build` | Passed; the authenticated application chunk still produces a size warning, and Zod produces harmless annotation warnings. |
| `npm run check:browser-secrets` | Passed against the current production build. |
| `PW_CHANNEL=msedge npm run test:e2e -- tests/e2e/demo.spec.ts` | 3 passed, 1 skipped. Desktop/phone demo interactions, reset, account-storage isolation, and the unconfigured homepage were exercised. |

The browser command above uses POSIX environment-variable syntax. In PowerShell, set `$env:PW_CHANNEL='msedge'` first, then run the npm command. The skipped welcome-entry test requires frontend backend configuration, which this checkout did not have.

The validation preparation removed an unused legacy hook that referenced the retired `fetchPatientMedications` API, removed an unused type import, and aligned the supplement form’s input with the current `MedicationInput` fields (`color` and `imprint`, rather than the unsupported `brand` field).

Unit fixtures are synthetic; provider responses are mocked. Demo checks do not call account, backend, or AI services. No new live provider, shared database, production storage, or iPhone verification is claimed by these results. No remote database migrations or function deployments were performed.

The portfolio’s case study distinguishes Daniel’s work from the shared team product and links to the implementation history. Its screenshot shows the fictional sample routine, not clinical recommendations or live extraction output.
