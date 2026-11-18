# Credit card integration validation

Verified: 2026-11-16. **Implementation and authenticated local acceptance are complete.** Production deployment and normal environment activation were outside this change. Normal application data, Auth0 configuration and repository environment files remain unchanged.

## Final behavior

Published Rust wire shapes are normalized into frontend display models. Card summaries, complete unpaid/overdue totals, statements, embedded installment schedules, regular/financed purchases, authoritative payment reviews, payments and existing-transfer allocations work through the real authenticated proxy. Currency metadata, null draft settlement, statement item versions, original operation keys and exact decimal values are preserved.

Payment preview uses a read-only repeatable-read PostgreSQL transaction. Cash source balances apply the complete ledger signs (including income/openings/adjustments), not card-only arithmetic. Metadata saving, unsupported financial corrections and billing-calendar edits remain unavailable as agreed. Limit PATCH uses version-aware read/reconcile rather than an invented durable replay guarantee.

## Observed verification

| Check | Result and scope |
| --- | --- |
| Rust workspace | **132 passed**, zero failed; one opt-in browser-fixture seeder ignored in the default suite. That seeder was separately executed successfully against the authenticated disposable environment. |
| Frontend/shared unit tests | **81 web + 18 shared-component tests passed**. |
| Authenticated card browser tests | **4 passed**: desktop/mobile setup, lost-response purchase recovery, financed/regular spending, schedule/credit/expense reconciliation, closure, partial/final payments and allocation. |
| Existing cash workflows | **6 passed**: desktop/mobile opening balance, expense create/edit/delete and paired-transfer delete/reconciliation. |
| Authenticated ownership checks | **31 passed**: 15 foreign/missing endpoint pairs plus a foreign payment source; 404 envelopes agreed and rejected requests changed no financial rows or receipts. Foreign ownership used local-only fixtures, not a second fabricated authentication session. |
| Connected accessibility/layout | **14 checks passed**: seven real card surfaces at 320/1440px; axe WCAG 2 A/AA and 2.1 A/AA found zero violations; no page exceptions or horizontal overflow. Accessibility-tree names/roles/headings/dialogs were reviewed. |
| Connected keyboard review | Setup focus/Tab order, warning dialog cancellation with Enter, and payment review with Enter passed. Disabled review fields and explicit confirmation controls were present in the accessibility tree. This is not a claim of formal VoiceOver/NVDA certification. |
| Connected settings recovery | Committed-but-lost response plus real 401/reauthentication, uncommitted reviewed resubmission, concurrent value preservation, no-op version retention and null clearing passed. Original test limit restored; ledger/allocations/receipts unchanged. |
| Authenticated flag-off check | Card setup hidden, overview gated, proxy returns 404, and no UI card-summary request mounted. Flag-on behavior was exercised by the four card journeys. |
| Restore rehearsal | A logical backup restored into a second disposable database matched fingerprints for all **29 public tables** and identity sequences; constraints validated and receipts were complete; source unchanged during rehearsal. |
| Types/lint/builds | All four workspace TypeScript projects, repository ESLint with warnings denied, Rust format/Clippy, Next.js production and Storybook production builds passed. |
| Mocked preview QA | Earlier 21 Storybook checks at 320/768/1440px passed; these remain separate from the authenticated evidence. |
| Contracts/diffs | OpenAPI has 32 paths/42 operations including payment preview; 21 checked backend/frontend fixture cases match; whitespace and documentation links checked. |

## Test corrections discovered by connected execution

The card billing test now finds Record payment as the actual navigation link. The user separately approved the narrow legacy-test extension in `e2e/finance.spec.ts`: choose an asset category instead of assuming the first reference type is cash; use accessible textbox names instead of required-marker label text; handle native and MUI selection. Expected financial values remain unchanged. Insignificant all-zero fractional suffixes are removed before exact integer-string comparison, so `85.00` equals the expected `85` while any nonzero cents still fail. No floating-point financial assertions were introduced by that correction.

The funded-source preview regression first failed before its fix, then proved source 10435.68 → 8435.68 after a 2000 payment against independent account reads and the actual committed payment.

## Isolated environment and cleanup

The current API and a production-built frontend ran locally against a uniquely named fresh `_e2e` database with the existing Auth0 tenant/client configuration. The user signed in through Auth0 in a separate Chrome window. Cookies were saved privately (0700 directory/0600 file), never printed or committed. A local-only foreign fixture owner supported authorization checks without creating an external account.

The test card flag was enabled only in the test frontend process. A second process verified flag-off behavior. After verification, all three temporary servers were stopped, both the source and restore test databases were removed, and the private authenticated storage state/traces were deleted. The normal database and both normal frontend environment files were untouched. There is no remaining running test app at localhost:3000.

The API binary hash and frontend build identity were recorded privately during the rehearsal. This demonstrates local compatibility/data restore, not an actual production rollback or deployment.

## Repeating the connected tests

Use a dedicated isolated API/database, completed Auth0 test user, private Playwright storage state and explicit test writes opt-in. Set `SPENDSENSE_E2E_BASE_URL`, `SPENDSENSE_E2E_STORAGE_STATE` and `SPENDSENSE_E2E_ALLOW_WRITES=1`; enable cards only in the test frontend. Use a supported installed Playwright browser; this host used installed system Chrome through a temporary config override without changing dependencies.

From `apps/web`:

```sh
node node_modules/@playwright/test/cli.js test e2e/credit-cards.spec.ts
node node_modules/@playwright/test/cli.js test e2e/finance.spec.ts --grep "authenticated finance workflows"
```

For historical closure, set `SPENDSENSE_E2E_DATABASE_URL` to a dedicated database ending `_e2e` and `SPENDSENSE_E2E_USER_ID` to the already-provisioned local test user ID. From `SpendSenseApi`:

```sh
SPENDSENSE_E2E_ALLOW_WRITES=1 cargo test -p spendsense-postgres --test statement_payments seed_authenticated_browser_fixtures --locked -- --ignored --nocapture
```

The opt-in seeder refuses other database names and requires an active self-person. It creates separate desktop/mobile historical drafts with 100-unit charges and 10000-unit same-currency sources, then prints the six ID assignments. Use `SPENDSENSE_E2E_CARD_ID`, `SPENDSENSE_E2E_STATEMENT_ID`, `SPENDSENSE_E2E_SOURCE_ID` and their `_MOBILE` counterparts. Generate fresh fixtures before repeating the mutation scenario; it intentionally closes and pays its bill. No production clock override or test HTTP endpoint exists.

## Implementation acceptance

- [x] Real authenticated desktop/mobile card journeys and independent financial reads passed.
- [x] Existing cash workflows and actual cross-owner rejection passed.
- [x] Connected accessibility-tree/axe/keyboard and settings/auth recovery review passed within the scope above.
- [x] Receipt/tab-loss/compatible artifact procedures defined; disposable backup/restore rehearsed.
- [x] Normal application data/configuration preserved; temporary credentials, services and databases cleaned up.
- [x] Source contracts, fixtures, runbooks and knowledge indexes reflect verified behavior.

## Production adoption checklist (not executed by this implementation)

- [ ] Select/record the intended deployment's compatible artifacts, backup policy, monitoring and incident ownership.
- [ ] Apply the release/recovery runbook to that environment and any required deployment-specific accessibility/assistive-technology review.
- [ ] Deploy the compatible API/frontend pair and deliberately enable its server-only card flag; restart frontend afterward.

Production adoption is a separate operational action. These future steps do not mean that authenticated local implementation testing remains incomplete.

## Release and recovery runbook

This runbook defines the operational boundary for the current implementation. It does not assert that a production deployment, backup restore or authenticated rehearsal has happened.

### Before enabling cards

1. Assign a release owner and record the exact frontend/backend build identities, generated OpenAPI snapshot and contract-fixture revision. Preserve the tested artifacts together; a git commit alone does not identify an uncommitted working-tree build.
2. Verify both artifacts against the isolated authenticated environment, including the four desktop/mobile scenarios and independent balances, statements, allocations, schedules and expense reads. Complete the connected accessibility/ownership/recovery checks above.
3. Preserve a compatible frontend/backend pair before replacing it. Compatibility means the actual card summary names, embedded schedule, payment-preview route, mutation fields and recovery guarantees agree. The older provisional frontend is not a compatible fallback.
4. Verify the database backup/restore procedure preserves ledger rows, allocation links, account/transaction/card-operation receipts and their original snapshots together. Do not prune receipt tables or introduce expiry as part of this release; current creation/payment/allocation retries depend on those durable records. An operational backup policy is not proven by SQLx tests.
5. Enable the server flag only for the accepted environment and restart the frontend. Observe representative summary, preview and mutation errors using request IDs. Confirm payment/account reconciliation after the rollout. Do not record tokens, connection strings or raw financial payloads in release notes or logs.

### Rollback with recorded card data

- Stop advancing the rollout and retain the current compatible pair while diagnosing. Once card data exists, do not use `CREDIT_CARD_EXPERIENCE_ENABLED=false` as rollback: it removes obligations, payments and recovery access.
- Redeploy only a preserved pair that passed the same card contract and authenticated rehearsal. Keep the card flag enabled and retain the database's current committed financial history and receipts. Rolling application artifacts back must not roll the database back past committed financial operations.
- If no compatible fallback exists, retain the compatible service and roll forward with a reviewed fix. Never substitute the old provisional frontend or remove card routes to make a health check green. If integrity is in doubt, treat the service as an incident and reconcile through authoritative records before encouraging more writes.
- After changing artifacts, independently read card/source account balances, unpaid bills, unallocated funds, allocations and original operation receipts. Retry only already retained original intents with their original keys. Continue only when those checks agree.
- A selective maintenance mode that blocks new purchases while preserving reads/payments/recovery is not implemented. If that capability is required for the deployment's incident policy, it needs a separately reviewed code plan before launch; this runbook does not pretend the all-off flag provides it.

### Unknown outcome with the original tab open

For setup, purchases, payments and allocation, keep the tab open and use **Retry original operation**. Do not change the values or create another intent. The stored key/payload addresses the original durable receipt. A successful replay can return an old result; refetch current statements and balances afterward.

For a credit-limit PATCH, use **Check current limit**, not receipt replay. Matching current state resolves the requested limit; an unchanged reviewed version permits explicit reviewed resubmission. A changed version/value requires review. Storage/auth/network failures retain recovery; they do not establish that the original write failed. Metadata changes remain unavailable.

### Lost tab or missing operation key

1. Do not immediately submit a replacement purchase/payment/setup with a new key. Closing the tab loses its local recovery record; the backend still retains the original financial receipt.
2. Reauthenticate and inspect the owned account, complete relevant transaction/transfer history, statement items/allocations and current summary. Date filters or a single page can hide the original operation; absence from a partial UI view is not proof of failure. An unchanged balance alone is also not proof under concurrent activity.
3. If the original key is available from retained client/support context, an operator can reconcile the exact caller/operation/key against its durable receipt and original result. Receipt scopes differ: account creation, transaction creation, `pay_statement`, and `allocate_payment`. Do not use another user's receipt or another operation's key namespace.
4. If the key is unavailable or several records could match, escalate for an authorized, owner-scoped, read-only receipt/ledger investigation. Correlate request IDs and linked transaction/transfer/allocation IDs. Do not guess from amount/description alone or modify/delete receipts to permit another write.
5. Confirm committed original records and current financial state before any new intent. If the outcome remains ambiguous, preserve that uncertainty and do not claim the original failed. A self-service receipt-discovery API and cross-tab recovery are not implemented.

### Re-enable or continue rollout

The release owner records the compatible artifact identities, reconciliation evidence and incident resolution, reruns the affected connected cases, then continues the rollout. A successful build, mocked preview or passing unit test cannot substitute for those connected checks. The connected and disposable restore procedures above were exercised locally; applying the artifact rollout/monitoring procedure to production remains a separate deployment action.

## Due-rule extension validation — 2026-11-17

- Rust workspace: **138 passed, 0 failed**, one opt-in browser seeder ignored. New checks cover tagged/legacy input, domain clamping/recovery, SQL/Rust parity for two years, direct SQL mixed/missing/null field rejection, fixed creation replay/conflicts, initial/closed/successor statements, installment schedules, due-month forecast/has_more, and populated old-card/statement/receipt upgrade preservation. Existing financial regressions remain passing.
- Web: **108 passed** across 11 files. Both rule payloads, mode draft preservation, Back/review/retry behavior, clamping and wire normalization are checked. TypeScript, targeted warnings-denied ESLint, Rust fmt/Clippy and Next production build pass. Backend/frontend copies contain **22** serialized contract fixtures and match exactly; OpenAPI was regenerated from the existing Rust exporter.
- Local activation: private pg_dump custom backup at `/tmp/spendsense-before-due-rules.dump` verified by pg_restore listing, then compatible API restarted at its existing 127.0.0.1:3002 bind. Migration 20261117000000 is recorded successful. Liveness/readiness return 200 and live OpenAPI publishes DueRuleDto. No normal financial account, purchase or payment was created for browser checking.
- Local native browser inspection confirmed the actual onboarding rule radios, following-month selector, November 20 / December 5 input and the next three cycle labels. Temporary preview tab was closed; screenshot retained locally. This is not a claim of a new automated accessibility or mobile audit.
- Added an opt-in authenticated fixed-day setup journey to e2e/credit-cards.spec.ts and updated offset setup fields. **Dedicated authenticated write browser tests were not run in this task:** no isolated Auth0 storage state was supplied. Earlier browser results above predate this extension and do not prove its new branch. Production deployment/backup policy remains outside this local activation.

## Shared month/day calendar — 2026-11-17

Billing now uses the design system's shared `DatePicker` in month/day mode instead of native date fields. The year is absent from the field, calendar header and calendar controls; full ISO reference dates remain internal. Shared-package tests cover controlled selection, yearless/full-date modes, leap dates, limits, maximum-only anchoring, keyboard movement/year-boundary selection, focus restoration, cancellation, disabled/error states, optional clearing and ISO form values. Eight date-picker tests pass alongside the existing 18 shared tests; all 108 web tests pass, including billing review/payload preservation with the shared calendar.

TypeScript, targeted ESLint, Next production build and Storybook production build pass. Storybook was inspected in light and dark modes; at 320px the open calendar remained inside the viewport without horizontal overflow. Native browser DOM inspection confirmed zero year controls in month/day mode, keyboard selection and trigger focus restoration. No authenticated financial write was needed or performed for this UI check. Storybook examples and the public component contract are documented in design-system/component-library.md.
