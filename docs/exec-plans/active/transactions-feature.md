# Move transactions into their own feature folder

**Status:** Building
**Updated:** December 24, 2026

This is slice 1 of the [frontend refactor](frontend-refactor.md).

## Purpose

Make transactions the first feature in the new structure, so later changes to it stay in one place. Nothing should look or behave differently for the user. It also shows whether the structure works before other features move.

## The structure

- `features/<name>/` has three parts: `screens` (display only), `api` (all its calls to the backend) and `logic` (form state and preparing data).
- `shared/` holds code that two or more features really use.
- A feature may import from `shared/`, never from another feature. When a screen needs two features, the page in `app/` combines them.

All of this lives in `apps/web`.

## Scope

**Included**

- The transaction list, form and details from `components/finance/transactions.tsx`.
- Transfers from `components/finance/transfers.tsx`. They stay with transactions because both use the same history, form and details page.
- `TransactionCards`, the transaction list display, moves to `shared/` because accounts, the dashboard and credit cards use it too.
- A lint rule for the new folders, so a forbidden import fails `verify`.

**Not included**

- Any change to what the user sees, to amounts, or to business rules.
- Moving other features. Until they move, `shared/` may point to their existing common files (`shared.tsx`, `workspace.tsx`).
- Generating API types, and moving the due-date calculation to the backend.

## Steps

1. Add tests for behavior that has none today: transaction details, editing and deleting, and retrying a transaction after a lost response.
2. Move `TransactionCards` to `shared/`.
3. Move the API calls, then the form logic, then the screens.
4. Let the page pass the credit card purchase form into the transaction form, so transactions no longer import credit cards.
5. Add the lint rule, and update `AGENTS.md`.

## The stack

Each part is a small PR built on the one before, under about 800 changed lines, not counting code moved without edits.

1. **Tests** for the behavior that has none today.
2. **Shared list:** move `TransactionCards`.
3. **API and logic:** move the API calls and the form logic.
4. **Screens and lint rule:** move the screens, let the page pass in the card form, and turn on the import rule.

If part 3 or 4 grows past the limit, split transfers into their own part.

## How we know it works

- Every existing test passes with only its import paths changed.
- The new tests pass before the move and after it.
- `verify` and the production build pass.
- A deliberate import from one feature to another makes `verify` fail.
- The transaction pages look and work the same in the browser, using test data.

## Progress

- [x] Check what uses the transactions code (December 24, 2026)
- [x] Owner asked to implement the shipping flow, which includes this plan (December 24, 2026)
- [x] Step 1: tests for details, editing, deleting and retrying (December 24, 2026)
- [ ] Steps 2 to 5. Start after the stack that holds step 1 has merged

## Surprises & Discoveries

- Existing tests cover saving a transfer after a lost response, but not the same case for a transaction, and nothing in the unit tests opens the transaction details page.
- The import rule can use `eslint-plugin-import`, which is already installed with the Next.js lint setup.

- The new tests were checked by breaking the screen in eleven ways. A second agent found three of those slipping through the first version. Each break now makes a test fail.
- Tests now run in the Mexico City time zone. GitHub runs in UTC, where a missing time zone offset went unnoticed.
- **Possible double recording, fixed for transactions (December 24, 2026).** If a response was lost and the retry was refused because the session had expired, the form forgot the original request, so saving again could record it twice. A new transaction now stays in the browser tab until its outcome is known. This was done in its own PR, before moving the code.
- **The same problem in transfers, fixed (December 24, 2026).** They kept the original in the tab, but deleted it when a retry was refused with a 401 or 403. They now follow the same rule as transactions. This was also its own PR.

## Decision Log

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-24 | Keep transfers inside the transactions feature | They share the form and details page; splitting them would make two features depend on each other | - |
| 2026-12-24 | Write the missing tests before moving code | Otherwise a move could break something without any check noticing | - |

## Outcomes & Retrospective

To be filled in when done.
