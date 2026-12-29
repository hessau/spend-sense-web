# Carry unfinished items over

**Status:** Done; changed on December 29, 2026 after the owner's audit; merged on December 29, 2026
**Updated:** December 29, 2026

## Purpose

When a new month starts, a person sees what the last one left unpaid. They can move it to this month or record that it was paid. This is slice 4 of the budget. The rules are in the API project's `docs/exec-plans/completed/budget-carryover.md`. The API decides what is unfinished; these pages only show it.

## Scope

**Included**

- On the budget page, a list of what the last month left unfinished, below this month's items
- A box to choose each one, one box for all, and one button that carries over what is chosen
- For each one: Record payment and Link transaction
- On a transaction's page, those items can be chosen too

**Not included**

- Dismissing an item, and opening the earlier month (slice 5)

## Steps

Each step is its own PR, built on slice 3's. The API's PRs merge and deploy first.

1. **Connection:** let the server boundary pass the new route, and add the API call and types. Protected (`apps/web/app/api`), so the owner reviews it.
2. **Screens:** the list and its actions, and the transaction page.

## How we know it works

- Rent left with 3,000 unpaid in January is listed in February with that amount. Carrying it over moves it to February's expenses.
- Several are carried over at once. If one changed meanwhile, the page tries once more with the others by itself, and says which one to check.
- Paying it late, or linking a payment, takes it off the list without moving it.
- February's own rent and January's have different names for screen readers.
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
| 2026-12-29 | D5: one route carries over one or many items, all or none | The page has one button. It replaces the route for one item, which was never merged. The alternative was to keep both | `budget-items/{id}/carry-over` |
| 2026-12-29 | December 29, D5: the page tries once more by itself, with the items that are still as they were shown | The owner's choice in the audit: one item must not hold up the others. One that changed is left out, because its amount may not have been seen | The person presses the button again |
| 2026-12-29 | Boxes to choose items, and one button | The owner's choice in the audit: one by one is too much work with many items | A button on each item |
| 2026-12-28 | D4: nothing is carried over by itself | Money planned for food and never needed should not come along. The alternative was to carry everything | - |
| 2026-12-28 | D10: it asks nothing first | The item is expected today, and its date can be edited afterwards. The alternative was to ask for a date | - |
| 2026-12-28 | D14: the server boundary passes `budgets/{month}/carry-overs` and nothing near it | The page cannot reach the API otherwise. Without it, step 2 cannot be used | - |
| 2026-12-28 | D13: no dismiss button | The list shows only the last started month, so it empties by itself. The alternative was to save which ones were dismissed | - |

## Outcomes & Retrospective

Built, with one change after an independent review: the month that is left keeps the item as it was, and no sum of its links (D23). Browser tests passed at both sizes with a stand-in sign-in. Not tried with a real sign-in or real data.
