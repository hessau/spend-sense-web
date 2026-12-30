# Test charter

What a full check of SpendSense covers. `/test-app` works through this list, and every line ends up as passed, failed or not run in the report.

The requirements are the reference for expected behavior: `spendsense-product-requirements.md` in this project, and the budget requirements the owner keeps beside it. When the app and the requirements disagree, report it; do not decide which one is right.

## Checks of the code and the parts

These need the least, and run on any computer.

| Area | What to check | How |
| --- | --- | --- |
| Code | Typos, lint, types and unit tests pass | `./scripts/verify` |
| Builds | The app and Storybook build | The browser tests build both |
| API | Formatting, Clippy, unit and database tests pass | `./scripts/verify-full` in the API project (the database tests need Docker) |
| Public pages | `/login` and `/foundation` load on desktop and phone | Browser tests and exploring |
| Protection | Every page under the workspace sends a signed-out visitor to `/login`; `/api/backend/*` answers 401 | Browser tests |
| Components | Every Storybook story renders without errors and fits a phone screen | `components.spec.ts` |

## Checks with the real API

These need the API project, Rust and Docker. The sign-in is made up, so they need no Auth0 account.

| Area | What to check |
| --- | --- |
| Screens | Every screen opens with data and for a user who has nothing yet; nothing scrolls sideways (`screens.spec.ts`) |
| Problems | Loading, failed and lost answers, an expired session, refused forms, double submits, the keyboard, dialogs (`problems.spec.ts`) |
| Privacy | One user can never open, list or change what belongs to another |
| Onboarding | A new user completes the profile, creates a first account and reaches the dashboard |
| Accounts | Create, edit, deactivate, reactivate and close; several currencies with one primary; opening balances; a closed account is read-only |
| Transactions | Create, edit and delete income and expenses; the balance follows each change; filters and the list; dates in the user's timezone |
| Transfers | Record between two accounts; deleting removes both movements; different currencies stay separate |
| Categories | Create, rename, deactivate and reactivate; a deactivated one stays on past transactions |
| Dashboard | Balances by currency, period totals, spending by category and recent transactions match what was entered |
| Budget setup | First use, account roles, starting a month and continuing in it |
| Budget items | Add, edit, exclude and remove one-time and recurring items; totals and projections follow |
| Budget payments | Pay a planned item with a new or an existing transaction; move and remove the link |
| Budget months | Past, present and future views; carry-over review; planning a purchase |
| Credit cards | Create a card, billing dates, purchases, installments, statements, payments and allocation; recovery after a lost response |
| Settings | Profile and timezone changes take effect |

## Checks with the real Auth0

These run only on a computer with Auth0 settings and a test user, with `SPENDSENSE_E2E_AUTH0=1`.

| Area | What to check |
| --- | --- |
| Real sign-in | Log in, return to the dashboard or onboarding, log out, and an expired session returns to `/login` |

## In every area

- Empty, loading and error states, including the API being unreachable.
- Phone and desktop widths: nothing cut off, nothing scrolling sideways.
- Keyboard only: every action reachable, focus visible, dialogs trap and return focus.
- Money shown with the right precision and currency, never mixed across currencies.
- Refresh, back and a second tab do not lose or repeat an action.

## Not covered yet

- Statement and month changes that depend on today's date, beyond what seeded data allows. There is no test clock.
- Sign-up through Auth0 with a new email. The Auth0 test user is reused, and is new only to the empty test database.
