# Link payments to the plan

**Status:** Built and merged on December 29, 2026; waiting for one try with a real sign-in
**Updated:** December 29, 2026

## Purpose

A person can say which transactions pay for each planned item, so money is no longer counted twice: once as paid and once as still planned. This is slice 2 of the budget. The rules, and what the owner agreed to, are in the API project's `docs/exec-plans/completed/budget-payments.md`. The API calculates every status and amount; these pages only show them.

## Scope

**Included**

- On the budget page: each item's status, what is left, and its transactions
- From an item: record a new transaction for it, or link one that exists, in part or in full
- Each item's projected amount next to the real one
- A box that marks a payment lower than planned as the final one
- On a transaction's page: see its links, add one, or remove one
- The Budget entry in the menu

**Not included**

- Earlier months, repeating items and totals of actual activity. They belong to later slices.

## Steps

Each step is its own PR, built on the one before. The API's PRs merge and deploy first.

1. **Connection:** let the server boundary pass the four new routes, and add the API calls and types. Protected (`apps/web/app/api`), so the owner reviews it.
2. **Items:** show statuses and links, link an existing transaction, and remove a link, after a question.
3. **Record:** open the transaction form from an item, filled in, and save both together. It starts with an account marked Available that fits.
4. **Transaction page:** see, add and remove links.
5. **Browser test and menu entry.**
6. **Projected, real and final payment.** Added after the audit, on top of the other slices.

## How we know it works

- A planned 1,200 expense, recorded from the budget page, shows as paid, and the projected money left does not change.
- Linking half of a transaction shows the item as partially paid, with what is left.
- A link or a recorded payment whose answer is lost can be retried, and is saved once.
- Water planned at 500 and paid with 450 as the final payment is paid, shows both amounts, and nothing is left.
- Removing the link makes the item unpaid again. The transaction stays.
- `./scripts/verify` passes at each step, and `./scripts/verify-full` at the end.

## Progress

- [x] Step 1 (December 28, 2026)
- [x] Step 2 (December 28, 2026)
- [x] Step 3 (December 28, 2026)
- [x] Step 4 (December 28, 2026)
- [x] Step 5 (December 28, 2026)
- [x] Step 6 (December 29, 2026)

## Surprises & Discoveries

- A refused retry of a card purchase kept the tab locked, although it proves that nothing was saved. Recording for an item made that easier to reach, so new purchases now unlock. Statement payments and allocations keep the old behavior, because this was not checked for them.
- The transaction form starts with the first account that fits, which can be a savings account. It did so before this work.

## Decision Log

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-29 | "Projected" and "Real" on every item, and a box for the final payment, not ticked at first | The owner wants both amounts, and a lower payment is not always the last one | "Paid" and "left" only |
| 2026-12-29 | December 29, D24, after the audit: the card purchase form has the box too, when the amount is lower than what is left | The owner's choice. Cards are often used for less than planned, and unlinking and linking again is too much work | The row below |
| 2026-12-29 | On a transaction's page the box is always there; the card purchase form has none | That page does not know what is left of an item. A card purchase links the whole amount by itself. To make it the final one, unlink it and link it again with the box | - |
| 2026-12-28 | Recording from an item opens the normal transaction form, filled in through its address | It already handles accounts, card purchases, installments and lost answers. A form inside the budget page would repeat all of that | - |
| 2026-12-28 | Linking suggests all that is left of the transaction | The API gives that amount. Suggesting the smaller of it and what the item needs would make the page calculate | - |
| 2026-12-28 | Unlinking asks nothing first | Linking again undoes it, and no balance changes | - |
| 2026-12-28 | The server boundary passes exactly the four new link addresses, and nothing near them | The pages need these and no others. The alternative was a wider pattern | - |
| 2026-12-29 | The API lists the items that fit a transaction, and the page shows that list | The owner wants the rule in one place | The page choosing from the month's items by type and currency |
| 2026-12-29 | Unlinking asks first, everywhere | The owner's choice in the audit: the link and its amount are lost | Unlinking at once |
| 2026-12-29 | Recording starts with an account marked Available that fits | The owner's choice in the audit: payments leave from that money | The first account that fits |

## Outcomes & Retrospective

All five steps are built. Both budget browser tests pass at desktop and phone size on a production build, with a stand-in sign-in. Merged on December 29, 2026. To close: deploy the API first, and try it once with a real session.
