# Purchase planning

**Status:** Done; changed on December 29, 2026 after the owner's audit; merged on December 29, 2026
**Updated:** December 29, 2026

## Purpose

Before buying something large, a person sees what it would do to each month. This is slice 6, the last of the budget. The rules are in the API project's `docs/exec-plans/completed/budget-purchase.md`. The API calculates everything; this page only asks and shows.

## Scope

**Included**

- `/budgets/purchase`: a form with the price, the currency, how it is paid and the number of monthly payments, and below it the answer and each month with and without the purchase
- With cash or a debit card, the form asks for the first month. With a credit card it asks for the purchase date, and the API finds the months from the card's dates
- A warning when the purchase passes the card's credit limit
- After deciding: a button that opens the form to add the expense or to record the card purchase, already filled in

**Not included**

- Saving a purchase, interest, and comparing two options side by side

## Steps

Each step is its own PR, built on slice 5's. The API's PRs merge and deploy first.

1. **Connection:** let the server boundary pass the new route, and add the API call and types. Protected (`apps/web/app/api`), so the owner reviews it.
2. **Screen:** the page and its link on the budget page.

## How we know it works

- The answer is about the worst month, and says when the problem exists without the purchase too.
- A card purchase shows the card beside each payment, in the months when its bills are due.
- The button for cash appears only for one payment in this month, because only this month's plan can change.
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
| 2026-12-29 | "How will you pay?" offers cash or a debit card, and each credit card | The owner's choice in the audit: with a card it is clear where the debt is. Interest stays out | Only a first month and a number of payments |
| 2026-12-29 | December 29, D17 and D29: a purchase can start up to 24 months ahead, with a card or with cash | The owner's choice in the audit for cards. One limit for both is simpler to remember | 12 months |
| 2026-12-29 | December 29, D27: the card button always shows. For a later purchase the form starts at today, and a note says to record it when it is bought | The owner's choice in the audit: the date can be chosen in the card form, so there is no reason to hide the button | December 29, D22 |
| 2026-12-29 | December 29, D22: the card button is there only when the purchase date is today | The card form records what was bought. With a later date it would be refused, or lower the available credit now | A button for any date |
| 2026-12-29 | December 29, D23: the cash button is there only for one payment in this month | Later months cannot be planned yet, so the text says to add each payment once its month has started. The alternative was a button that adds only the first payment | - |
| 2026-12-29 | A button opens the right form, filled in | The owner's choice in the audit. A card purchase must be recorded on the card, not as a planned expense, or it would count twice | A sentence that always said to add an expense |
| 2026-12-28 | D6: nothing is saved | The page answers a question. The alternative was a saved list of wishes or goals | - |
| 2026-12-28 | D17: a price, a first month and a number of payments | They describe any way of paying. The alternative was to choose a card | - |
| 2026-12-28 | D20: the answer is that of the worst month | One bad month is what the person must know. The alternative was the state after the last payment | - |
| 2026-12-28 | D21: the page does not add the purchase to the plan | The budget page already adds planned expenses, and only for this month. The alternative was a button that opens that form with the price filled in | - |
| 2026-12-28 | D22: the server boundary passes `budget-purchase-preview`, and nothing near it | The page cannot reach the API otherwise | - |

## Outcomes & Retrospective

Built as planned. After an independent review, the answer also says when a month has a problem without the purchase, and when the figures are not complete (D24 of `budget-other-months.md`). Browser tests passed at both sizes with a stand-in sign-in. Not tried with a real sign-in or real data.
