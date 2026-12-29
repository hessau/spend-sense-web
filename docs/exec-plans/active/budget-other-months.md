# Other months and budget health

**Status:** Built; changed on December 29, 2026 after the owner's audit; waiting for merge
**Updated:** December 29, 2026

## Purpose

A person sees whether the month's money covers the plan, what the next six months look like, and how earlier months turned out. This is slice 5 of the budget. The rules are in the API project's `docs/exec-plans/active/budget-other-months.md`. The API calculates everything; these pages only show it.

## Scope

**Included**

- On the budget page: the health of each currency, and links to the two pages below
- `/budgets/outlook`: the next six months
- `/budgets/past`: one earlier month at a time, with its plan and payments

**Not included**

- Planning or changing anything in another month, charts, alerts, and money that was not planned

## Steps

Each step is its own PR, built on slice 4's. The API's PRs merge and deploy first.

1. **Connection:** let the server boundary pass the new routes, and add the API calls and types. Protected (`apps/web/app/api`), so the owner reviews it.
2. **Screens:** health on the budget page, and the two new pages.

## How we know it works

- A month that is 500 short with 500 in reserve says that it needs the reserve.
- The outlook lists six months for each currency, and says that later card purchases are not in it.
- The past page opens on the newest earlier month, and another one can be chosen. With none, it says so.
- An item that was carried over is marked in the month it left. A payment of it shows in the month of its date.
- `./scripts/verify` passes at each step.

## Progress

- [x] Step 1 (December 28, 2026)
- [x] Step 2 (December 28, 2026)

## Surprises & Discoveries

None yet.

## Decision Log

The owner asked for this plan to be written and built without waiting, so every decision here is open to audit. The numbers are those of the run's decision log.

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-29 | A payment counts in the month of its own date, also for an item that was carried over | The owner's choice in the audit. The API decides it, and the page says so | The month in which the payment was linked |
| 2026-12-28 | D5: health is one of three short sentences, with a color | Words say what a color or score cannot. The alternative was a score | - |
| 2026-12-28 | D15: a past month shows plan and payments | They are saved facts. The alternative was to rebuild old balances too | - |
| 2026-12-28 | D16: the outlook is read only | The alternative was to plan items in future months | - |
| 2026-12-28 | D24: a notice says when a bill waits to be closed or an account has no role | The figures are then not complete. The alternative was to show them without a hint | - |
| 2026-12-28 | D18: two pages of their own, reached from the budget page | The budget page is already long, and the phone's menu bar is full. The alternative was to add sections to the budget page | - |
| 2026-12-28 | D19: the server boundary passes `budget-outlook` and `budgets/{month}/results`, and nothing near them | The pages cannot reach the API otherwise. `GET budgets` already passed, because the address is that of starting a month | - |
| 2026-12-28 | D24: the types and the contract include `closing_pending` and `roles_missing`, and the pages show a notice for each | They say when the figures are not complete: a card bill that is not closed yet, or an account without a role. The alternative was to guess the missing amounts | - |

## Outcomes & Retrospective

Built as planned. An independent review found that the outlook could be incomplete without saying so; two notices were added (D24). Browser tests passed at both sizes with a stand-in sign-in. Not tried with a real sign-in or real data.
