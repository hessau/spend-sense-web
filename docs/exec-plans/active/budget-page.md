# Budget page: this month's plan

**Status:** Built and merged on December 29, 2026; waiting for one try with a real sign-in
**Updated:** December 29, 2026

## Purpose

The user can open `/budgets`, plan the current month, and see how much money should be left at the end of it. This is the last step of budget slice 1. The API side is finished: `docs/exec-plans/completed/budget-this-month.md` in the API project.

## Scope

**Included:** first-time setup, starting a month, the month's figures, account roles, card payments due, and one-time income and expenses.

**Not included:** a menu entry (it comes with slice 2, because until payments can be linked, a paid expense counts twice), linking payments, recurring items, other months, budget health, a dashboard summary, and changing the time zone after setup.

## What the user sees

`/budgets` shows one of three views. The API decides which one.

**1. Setup**, when budgets were never set up

- Time zone, suggested from the browser.
- A role for each account that is not a credit card, as three radio buttons. **What do these mean?** opens one explanation for all of them. Nothing is chosen in advance.
- One button: **Start budgeting**.
- With no accounts yet, a link to add one.

**2. Not started**, when this month has no budget

- The month's figures, labeled **Forecast · not saved**.
- **Start this month** copies last month's roles and asks only about new accounts.

**3. This month**, from top to bottom

| Part | Contents |
| --- | --- |
| Figures, one group for each currency | **Projected money left** (largest), available now, income still expected, remaining commitments. Reserve is shown apart, marked as not included |
| Income, then expenses | Name, category, date and amount. Each can be edited, included or excluded, and removed |
| Card payments due | Amount for each card. If a bill needs closing, it says newer purchases are missing |
| Accounts | Balances and role, which can be changed. An account without a role says its money is not counted |

- Excluded items stay in the list with the label **Excluded**, not only a different color.
- Adding and editing use one dialog, full screen on phones. Removing asks first.
- The page says that plans do not move money.

## How it behaves

- Every figure comes from the API. The page adds up nothing.
- After each change, the page loads the month again.
- Setup, starting a month and adding an item keep the original request in the tab until its result is known, so a lost response cannot save it twice. This uses `lib/financial-operations.ts`, as transactions do.
- Changes send the version they are based on. If something changed elsewhere, the page loads the current values and asks the user to try again.
- If an edit's response is lost, the page loads the month again to show what was saved.
- A line under the title says when the month ends. Once it has, by the device's clock in the budget's time zone, the line says so and offers the new month. The page never moves by itself while someone may be typing. The API still decides which month it is.
- When the tab is shown again, or the API refuses a change because the month ended, the page loads the new month.

## Steps

Each step is its own PR, under 800 changed lines, built on the one before. The code goes in `apps/web/features/budgets`, with `screens`, `api` and `logic`, as in the [frontend refactor](frontend-refactor.md).

1. **Connection:** let the server boundary pass the eight budget routes, and add the API calls and types. Protected (`apps/web/app/api`), so it needs the owner's approval.
2. **Setup and starting a month:** the page and its first two views.
3. **This month:** figures, card payments and account roles.
4. **Items:** add, edit, include or exclude, and remove.
5. **Browser test:** one Playwright test of the whole flow. Protected (`apps/web/e2e`), so it needs the owner's approval.

## How we know it works

| Situation | Expected result |
| --- | --- |
| First visit | Setup; it cannot be sent until every account has a role |
| Setup's response is lost, then retried | One setup, and the month opens |
| Month not started | Forecast label; nothing is saved by looking |
| MXN and USD accounts | Two separate groups of figures |
| An expense is excluded | It stays listed as excluded, and the figures are the API's new ones |
| Adding an item is retried after a lost response | One item |
| An item changed in another tab | The edit is refused and the current values appear |
| A card bill waits to be closed | The page says newer purchases are missing |
| A phone screen, and keyboard only | Every amount and action can be reached |

Run `./scripts/verify` at each step, and `./scripts/verify-full` at the end of the plan in both projects. The browser test needs a running API with a throwaway database and a test user the owner signs in. Also at the end, try the budget migration on a database that already has data.

## Progress

- [x] Step 1 (December 27, 2026)
- [x] Step 2 (December 28, 2026)
- [x] Step 3 (December 28, 2026)
- [x] Step 4 (December 28, 2026)
- [x] Step 5 (December 28, 2026)
- [x] The budget migration on a throwaway database that already has data (December 28, 2026)
- [ ] The browser test with a real Auth0 test user. The owner accepts the stand-in sign-in for now, and the API project's passing GitHub checks instead of its `verify-full` (December 28, 2026)

## Surprises & Discoveries

- The import rule between features does not exist yet; it is part of the refactor's first slice. Until then, reviews check that budgets import no other feature.
- A browser in a time zone the API does not offer gets no suggestion, and setup waits for a choice.
- The browser test ran against the real API code with a stand-in sign-in service, because the owner was away. It covered setup, a month not started and a month already started, on desktop and phone.
- Two existing card browser tests fail when the payment dates load slowly: they press **Save card** before the dates arrive. They are fixed in a pull request of their own.

## Decision Log

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-27 | Build budgets in the new folder structure, before the refactor is finished | New code would otherwise have to move later | - |
| 2026-12-28 | The browser test continues from wherever its user is | Setup happens once for each user and starting once a month, so a second run cannot repeat them | - |
| 2026-12-28 | The browser test compares the page's totals with what the API sent, not with an earlier total | It can then run at the same time as other tests with the same user. The exact effect of an item is tested in the API project | - |
| 2026-12-28 | A new item starts with the currency of the last one added in that browser. The first time, it asks if there is more than one | A wrong currency changes the figures without the user noticing | - |
| 2026-12-28 | An added item whose answer was lost can be retried after its month ends, and the page says when it was saved there | It would otherwise be missing from the new month without a reason | - |
| 2026-12-28 | When an edit is refused because the item changed elsewhere, its dialog closes and the list shows the current values | Merging two edits would need rules nobody agreed on. The user types the edit again | - |
| 2026-12-28 | A new role is saved with a button, not on choosing it | With a keyboard, moving through the choices would save each one on the way | - |
| 2026-12-28 | Roles are radio buttons, explained in one section that opens when asked | The owner wants short choices, with the detail for those who need it. A tooltip needs a pointer, which phones do not have | One line for each role |
| 2026-12-28 | The page says by itself when the month has ended, without asking the API | A tab left open no longer shows an old month as if it were current. A wrong clock can only show the line at the wrong time | - |
| 2026-12-28 | Load the month again when the tab is shown again, instead of using a timer for midnight | It also picks up changes made in other tabs. A line on the page says when the month has ended | - |
| 2026-12-28 | With no account that can have a role, setup only offers to add one | Without money there is nothing to plan with | - |
| 2026-12-27 | Choose no account role in advance | A wrong guess would change the figures without the user noticing | - |

## Outcomes & Retrospective

To be filled in when done.
