# Purchase planning

**Status:** Built; waiting for the owner's audit and merge
**Updated:** December 28, 2026

## Purpose

Before buying something large, a person sees what it would do to each month. This is slice 6, the last of the budget. The rules are in the API project's `docs/exec-plans/active/budget-purchase.md`. The API calculates everything; this page only asks and shows.

## Scope

**Included**

- `/budgets/purchase`: a form with the price, the currency, the first month and the number of monthly payments, and below it the answer and each month with and without the purchase

**Not included**

- Saving a purchase, choosing a card, interest, credit limits, comparing two options side by side, and adding the purchase to the plan from here

## Steps

Each step is its own PR, built on slice 5's. The API's PRs merge and deploy first.

1. **Connection:** let the server boundary pass the new route, and add the API call and types. Protected (`apps/web/app/api`), so the owner reviews it.
2. **Screen:** the page and its link on the budget page.

## How we know it works

- The answer is about the worst month, and says when the problem exists without the purchase too.
- Changing anything in the form removes the old answer, so it never stands next to other values.
- A price that is not above zero, or has too many decimals, is not sent.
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
| 2026-12-28 | D6: nothing is saved | The page answers a question. The alternative was a saved list of wishes or goals | - |
| 2026-12-28 | D17: a price, a first month and a number of payments | They describe any way of paying. The alternative was to choose a card | - |
| 2026-12-28 | D20: the answer is that of the worst month | One bad month is what the person must know. The alternative was the state after the last payment | - |
| 2026-12-28 | D21: the page does not add the purchase to the plan | The budget page already adds planned expenses, and only for this month. The alternative was a button that opens that form with the price filled in | - |
| 2026-12-28 | D22: the server boundary passes `budget-purchase-preview`, and nothing near it | The page cannot reach the API otherwise | - |

## Outcomes & Retrospective

Built as planned. After an independent review, the answer also says when a month has a problem without the purchase, and when the figures are not complete (D24). Browser tests passed at both sizes with a stand-in sign-in. Not tried with a real sign-in or real data.
