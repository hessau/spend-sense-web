---
name: test-app
description: Runs a full check of SpendSense on this computer and writes a findings report. It runs every test this computer can run, explores the app against the test charter, and lists what could not run here. Use when asked to test, check or QA the app, on a laptop or on a server.
---

# Test the app

Work through [the test charter](../../../docs/validation/test-charter.md) and end with one report. The same steps work on every computer: what cannot run here is reported as not run, never as passed.

Paths are from the frontend project's root. The API project is expected beside it as `../SpendSenseApi`.

## Rules

- A failing test is a finding. Never weaken, skip or delete a test, and do not fix product code during this run.
- The browser tests use their own database, `spendsense_e2e`, and empty it on each start. Never point a test at another database.
- The tests use the real API. Only the sign-in is made up. Never make up an API answer, except a failure that cannot be caused on demand.
- Never add a test mode, a flag or a way around the sign-in to the app or the API, not even for a moment. The tests need none: see "How the made-up sign-in stays safe" in the README.
- Never print or copy the contents of `apps/web/.env.e2e`, `.env.local` or `apps/web/.auth/`.
- Nobody may be there to answer. When a step cannot run, write down why and continue with the next.

## 1. Find out what can run here

```bash
cd apps/web && pnpm install --frozen-lockfile && pnpm exec playwright install chromium && pnpm exec playwright test --list
```

On Linux, use `playwright install --with-deps chromium` the first time. If the output says "Tests that need the API will not run here", copy the reason into the report. Install nothing to fix it: the owner decides that. Then skip steps 4 and 5.

## 2. Code checks

- `./scripts/verify` in this project.
- If `../SpendSenseApi` exists: `./scripts/verify-full` there. Without Docker its database tests are reported as not run.

## 3. Browser tests

```bash
cd apps/web && pnpm exec playwright test
```

This builds the app, the API and Storybook, and starts them on their own ports with an empty database. The first run takes some minutes longer, so run it in the background. Read failures in `apps/web/test-results/` (each has a screenshot and `error-context.md`) and `test-runs/api.log`.

## 4. The real Auth0 sign-in (only where it is configured)

```bash
cd apps/web && SPENDSENSE_E2E_AUTH0=1 pnpm exec playwright test
```

Run it after step 3 has finished and stopped its servers. If the output says that Auth0 settings or a test user are missing, report the "Real sign-in" row as not run: another computer covers it.

## 5. Explore

Start the app and leave it running in the background:

```bash
cd apps/web && SPENDSENSE_E2E_HOLD=1 pnpm exec playwright test --project=hold
```

Then give each charter area to a `qa-tester` agent, a few at a time. When all are done, run `touch apps/web/.auth/stop`, wait until the background command ends, and delete `apps/web/e2e/explore/`. Do not kill the command: that leaves its servers running.

## 6. Report

Write `test-runs/<date>-<computer name>.md` (the folder is not committed):

```md
# Test run, <date>, <computer name>

**Could run here:** <everything | no real Auth0 sign-in | no API>
**Result:** <n> findings, <n> charter lines passed, <n> not run

## Findings
### <short title>
- **Area:** <charter area>
- **Severity:** blocks use | wrong result | confusing | cosmetic
- **Steps:** numbered, from a fresh sign-in
- **Expected:** with the requirement it comes from
- **Actual:** with the screenshot or trace path
- **Seen:** <n> of <n> tries, desktop/phone

## Charter
One line per charter row: passed, failed (finding title) or not run (why).

## Not run here
What another computer must cover, so two reports together leave nothing out.
```

End by telling the owner the report's path, the number of findings by severity, and what was not run.
