# SpendSense frontend

Next.js 16, React 19, MUI, and the shared SpendSense design system. The app connects to the existing SpendSense API; financial values remain decimal strings and balances remain separate by currency.

## Run locally

Requires Node.js 24 and pnpm 10.

```bash
pnpm install
cp .env.example apps/web/.env.local
pnpm dev:web
```

Configuration belongs in **apps/web/.env.local**. Next.js runs from that directory; a root `.env.local` is not loaded by the web app. Set `API_BASE_URL` to the API origin, for example `http://127.0.0.1:3002` (without `/v1`). Never commit environment files with credentials.

Open [SpendSense](http://localhost:3000). The public `/foundation` route remains available for design-system previews.

## Auth0 setup

1. Create an Auth0 **Regular Web Application** for this server-rendered frontend. The API's development SPA client is a separate application.
2. Enable the desired database/social connections and signup. Configure password recovery and optional email verification in Auth0 Universal Login.
3. Register `http://localhost:3000/auth/callback` as an Allowed Callback URL and `http://localhost:3000` as an Allowed Logout URL. Use the corresponding HTTPS URLs for deployed environments.
4. Set these server-only variables in `apps/web/.env.local`:

```dotenv
APP_BASE_URL=http://localhost:3000
AUTH0_DOMAIN=your-tenant.auth0.com
AUTH0_CLIENT_ID=your-web-application-client-id
AUTH0_CLIENT_SECRET=your-web-application-client-secret
AUTH0_SECRET=your-generated-64-character-hex-secret
AUTH0_AUDIENCE=your-spendsense-api-identifier
```

Generate `AUTH0_SECRET` with `openssl rand -hex 32`. The API audience and tenant must match the backend's `OIDC_AUDIENCE` and `OIDC_ISSUER`. Use RS256 access tokens for the API. Enable refresh tokens/offline access for the custom API if you want session token renewal. Restart the frontend after changing configuration.

Authorize the frontend application for **user-delegated access** to the custom API: in Auth0, open **Applications → APIs → your SpendSense API → Application Access**, edit the frontend application's access, and enable User-Delegated Access. An API using per-app authorization requires this explicit grant for the web application's client ID. If missing, Auth0 returns `invalid_request` with “Client … is not authorized to access resource server …” before showing the signup/login form. The frontend reports this configuration error and logs selected callback error fields in the Next.js server console; it does not log tokens or sessions.

The official Auth0 Next.js SDK handles login, signup, callback, logout, encrypted HTTP-only sessions, and access-token renewal. Tokens stay on the server. `/api/backend/*` attaches the access token to allowlisted backend requests, checks mutation origins, preserves idempotency keys and request identifiers, and disables caching. `/auth/access-token` is disabled.

The login page explains missing configuration. Finance routes require a session. The frontend loads the local profile first, sends only missing completion fields, and loads reference data only after completion. Provider email and completed fields are read-only. Backend identity/profile errors remain visible and request reauthentication when appropriate.

## Product routes

- `/dashboard`: currency-separated current balances, period income/expenses, category spending, account balances and recent history; combined date/account/currency filters.
- `/onboarding`: complete the local profile, then create the first account and opening balances.
- `/accounts`, `/accounts/new`, `/accounts/:id`, `/accounts/:id/edit`: filters, metadata, balances, recent history, account status changes, currency addition/reactivation/deactivation and primary-currency changes.
- `/categories`: personal category create/edit/lifecycle controls and immutable system categories.
- `/transactions`, `/transactions/new`, `/transactions/:id`: combined filters, pagination, details, income/expense/adjustment forms and confirmed deletion. Transfer movements resolve to their whole transfer for details and mutations.
- `/budgets`: this month's budget. Set up once, then start each month; before that, its figures are a forecast. Each item shows its projected and real amounts, and can be paid from here: record a transaction for it, or link one that exists. The page of a transaction shows its links too.
- `/budgets/repeating`: what each new month starts with: every month, twice a month or every year. Changes count from the next month that is started.
- `/budgets/outlook`: what each of the next six months should leave, from repeating items and known card payments. Read only.
- `/budgets/past`: what an earlier month planned, and what was paid or received. Read only.
- `/budgets/purchase`: what a purchase would do to each month, paid with money or with a credit card. Nothing is saved; a button opens the form that records it.
- `/transfers/new`: same/cross-currency transfer review, exact amounts and rate, duplicate-submit protection and unknown-outcome recovery.
- `/settings`: read-only completed profile.

Transfers and new transactions retain the original payload and idempotency key in **tab-scoped session storage**, namespaced by local user and operation. Lost responses leave the operation locked for retry, including after reopening the form in the same tab. Successful requests and confirmed rejections remove recovery data. Closing the tab clears browser session storage; resolve an unknown outcome before closing it. Recovery data contains the transfer or transaction details, never access tokens.

Date controls use local calendar days and submit UTC instants with an inclusive start and exclusive next-day end. Dashboard balances are current; period filters affect activity summaries. Money input accepts plain decimal strings and validates the configured currency precision.

## Validation

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm build:storybook
```

The frontend tests cover server access-token forwarding and origin checks, pending-profile gating, provider/profile errors, missing-field-only submissions, account ownership-free inputs, exact money, category compatibility, adjustment controls, history filters/pagination, primary currency protection, whole-transfer resolution and unknown-outcome retries.

See [frontend validation and remaining integration work](frontend-validation.md) before release. Authenticated browser acceptance and financial reconciliation require the configured identity provider and test backend.

## API and workspace

The Scalar contract snapshot is in `apps/web/lib/api/openapi.json`; `models.ts` follows its schemas. The running Scalar docs omit categories and reference-data schemas, so those contracts were verified against the adjacent SpendSenseApi source. API failures normalize `error.code`, `message`, `fields`, and `request_id`.

- `apps/web`: product routes, authentication, server API boundary and finance screens.
- `apps/storybook`: shared component documentation.
- `packages/design-tokens`: colors, typography, spacing and layout tokens.
- `packages/financial-components`: MUI theme, reusable shell and financial components.
- `design-system`: design, responsive behavior and accessibility rules.

Development commands: `pnpm dev:web`, `pnpm dev:storybook`, or `pnpm dev` for both.

## End-to-end tests

Playwright scenarios cover anonymous access plus authenticated onboarding, account creation, expense editing/deletion with balance reconciliation, and whole-transfer deletion. Desktop and compact projects are configured. They run against their own copy of the app and the API by default. Testing an app that is already running needs a dedicated test backend and an explicit opt-in to writing.

### Run them

```bash
cd apps/web
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright builds the app and starts it with the real API, so a development server on port 3000 can stay running. The database is `spendsense_e2e`, which is emptied on every start; no other database is touched. **Only the sign-in is made up**, so no Auth0 account is needed.

This needs the API project beside this one (or `SPENDSENSE_API_DIR`), Rust, Docker and `openssl`. The first run also builds the API, which takes some minutes. The output says what is missing; without the API, only the signed-out checks and `components.spec.ts` (every Storybook story) run.

| Port | What runs there |
| --- | --- |
| 3100 | The app |
| 3102 | The API |
| 3103 | The stand-in for Auth0 |
| 6106 | Storybook |

- `SPENDSENSE_E2E_HOLD=1 pnpm exec playwright test --project=hold` keeps all of it running for exploring, until you run `touch .auth/stop`. `SPENDSENSE_E2E_REUSE=1 pnpm exec playwright test` then runs only the temporary tests in `e2e/explore/` against it. Every other run refuses a port that is taken.
- Everything listens on this computer only, also on a server.
- The HTML report is in `test-runs/playwright-report/`, and the API's log in `test-runs/api.log`.
- `/test-app` in Claude Code runs all of this against [the test charter](docs/validation/test-charter.md) and writes a report.

### How the made-up sign-in stays safe

Neither the app nor the API has a test mode or a way around the sign-in, so there is nothing to switch off in production. Both check sessions and tokens as always. The tests only give them other settings:

- **The app** gets an invented Auth0 secret, and `e2e/support/users.ts` makes session cookies with it. No other copy of the app accepts them.
- **The API** gets a stand-in for Auth0 as its issuer (`e2e/support/issuer.mjs`), with a signing key made on every start. It still checks the signature, issuer, audience and expiry of every token.
- The API only talks to an issuer over HTTPS. `e2e/support/start-api.sh` builds its unchanged code with one more feature of its HTTP library, so that this copy can trust the stand-in's certificate. The copy is in `target/e2e`, apart from normal builds, which ignore that setting.

Keep it that way: never add a bypass to `apps/web/lib/auth`, `proxy.ts`, `app/api` or the API for a test. `problems.spec.ts` makes up single failures, such as a lost answer, because they cannot be caused on demand; every other answer comes from the API.

### Test the real Auth0 sign-in

In `apps/web`, `SPENDSENSE_E2E_AUTH0=1 pnpm test:e2e` signs a test user in on Auth0's own login page and takes it through onboarding. It needs Auth0 settings in `apps/web/.env.local` and in the API's `.env`, `http://localhost:3100/auth/callback` as an allowed callback URL and `http://localhost:3100` as an allowed logout URL in Auth0, and a test user in `apps/web/.env.e2e`:

```dotenv
E2E_USER_EMAIL=...
E2E_USER_PASSWORD=...
```

### Test an app that is already running

Set `SPENDSENSE_E2E_BASE_URL`, and Playwright starts nothing. After configuring Auth0 and starting the app, create a test session locally:

```bash
cd apps/web
mkdir -p .auth
pnpm exec playwright install chromium
pnpm exec playwright codegen --save-storage=.auth/complete.json http://localhost:3000
```

Log in as a **test user**, complete its profile, then close the codegen browser. Keep the ignored session file private. To run finance tests:

```bash
SPENDSENSE_E2E_BASE_URL=http://localhost:3000 SPENDSENSE_E2E_STORAGE_STATE=.auth/complete.json SPENDSENSE_E2E_ALLOW_WRITES=1 pnpm test:e2e
```

The budget test (`budgets.spec.ts`) uses the same session. It sets budgets up, starts the month or continues in it, depending on where that user is, and can run again. It also records and links payments for a planned item. It can run at the same time as the other tests, with the same user.

Onboarding additionally uses `SPENDSENSE_E2E_PENDING_STORAGE_STATE=.auth/pending.json`: capture a fresh authenticated user before completing its local profile. This scenario runs only on desktop, and needs a fresh pending user on subsequent runs. Set `SPENDSENSE_E2E_BASE_URL` to test an already-running deployed frontend. Tests create clearly named E2E financial records; closed accounts retain history, so use a disposable database. The authenticated card and cash write scenarios passed against an isolated database; see the credit card validation record. Fresh-user onboarding remains a separately configured scenario.

## Credit-card extension

The post-MVP card frontend adds overview, statements and installment routes under `/accounts/:id`, card setup/settings, expense previews with informational limit warnings, guided statement payments, existing-payment allocation and dashboard obligations. Card operation payloads and idempotency keys are retained in tab-scoped session storage for unknown-outcome recovery.

Keep the server-only `CREDIT_CARD_EXPERIENCE_ENABLED=false` while the backend is being implemented. Disabled card routes show an unavailable message, the proxy rejects candidate endpoints, and legacy asset forms send their original DTOs. Storybook includes clearly labeled mock previews under **Credit cards / Experience**.

The candidate adapter is isolated in `apps/web/lib/credit-cards`; it must be reconciled against the final backend OpenAPI before enabling live card workflows. See the [frontend integration contract](docs/contracts/credit-card-frontend.md), [implementation plan](docs/plans/credit-card-implementation.md), and [frontend validation record](docs/validation/credit-card-frontend.md). No backend implementation or migration is included here.

## Credit card integration and enablement

Card UI/API integration is implemented behind the server-only `CREDIT_CARD_EXPERIENCE_ENABLED` flag. Its default remains off. Configuration belongs in **apps/web/.env.local**; restart the frontend after changing it. Do not change `API_BASE_URL` to include `/v1`.

Deploy the compatible backend (including payment preview) first, then the frontend with cards disabled. In a dedicated authenticated test environment, enable the flag and complete the [connected checks](docs/validation/credit-card-frontend.md) before intended rollout. The [contract](docs/contracts/credit-card-frontend.md) documents actual requests, nulls, capability names and recovery guarantees. Card metadata edits, unsupported financial corrections and billing-calendar edits remain unavailable.

The current all-off flag also hides existing card obligations, payments and recovery access. Follow the release runbook and exercise a compatible rollback preserving those paths before enabling production cards. Authenticated local card/cash journeys, recovery, ownership, accessibility and disposable restore checks now pass; see the validation record. Production adoption remains separate.

The connected card spec is `apps/web/e2e/credit-cards.spec.ts`. Use `SPENDSENSE_E2E_BASE_URL`, a local `SPENDSENSE_E2E_STORAGE_STATE` file for a dedicated Auth0 test user, and `SPENDSENSE_E2E_ALLOW_WRITES=1`. The target must have cards enabled and an isolated database. The historical billing scenario additionally needs `SPENDSENSE_E2E_CARD_ID`, `SPENDSENSE_E2E_STATEMENT_ID` and `SPENDSENSE_E2E_SOURCE_ID` pointing to an owned eligible historical draft/source. Mobile uses separate IDs with `_MOBILE` suffixes to avoid concurrent projects modifying the same fixture. These records must be prepared only in a disposable test environment; there is no production clock override. Without the required environment, those scenarios remain skipped/unverified.

The [release and recovery runbook](docs/validation/credit-card-frontend.md#release-and-recovery-runbook) defines compatible artifact rollback, preservation of current financial history/receipts, and reconciliation after losing the original tab. The all-off flag is not a rollback mechanism once card data exists. Authenticated local acceptance and disposable backup/restore rehearsal passed. Production deployment and its environment-specific operations remain separate.
