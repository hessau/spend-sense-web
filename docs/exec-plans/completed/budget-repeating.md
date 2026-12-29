# Repeating items in the budget

**Status:** Done; changed on December 29, 2026 after the owner's audit; merged on December 29, 2026
**Updated:** December 29, 2026

## Purpose

A person plans rent, salary or a yearly bonus once and finds it in every month it belongs to. This is slice 3 of the budget. The rules are in the API project's `docs/exec-plans/completed/budget-repeating.md`. The API decides what a month gets and on which day; these pages only show it.

## Scope

**Included**

- "Repeats" in the form that adds an item: every month, twice a month or every year
- For an item that repeats, "Only this month" or "From now on" when editing or removing it
- A "Repeating items" page to see, add, edit and stop what repeats
- On the Start this month page, the items that starting will add

**Not included**

- Every week or two weeks, an end date, making an existing item repeat, and choosing which items to add when a month starts

## Steps

Each step is its own PR, built on the one before. The first is built on slice 2's last one. The API's PRs merge and deploy first.

1. **Connection:** let the server boundary pass the routes of templates, and add the API calls and types. Protected (`apps/web/app/api`), so the owner reviews it.
2. **Budget page:** the form, the mark, the choice, and the list before a month starts.
3. **Repeating items page.**

## How we know it works

- An expense added as "Every month" is in this month with its rhythm shown, and on the page of repeating items.
- Twice a month asks for two days and adds two items. Every year asks for a month, and says when the item will come if that is not this month.
- Editing an item that repeats changes only this month, unless "From now on" is chosen. Removing asks the same.
- A change on the page of repeating items leaves this month as it is, and the page says so. Adding something there asks whether it starts this month too.
- Before a month starts, its page lists each item it will get with its day and amount, and saves nothing.
- `./scripts/verify` passes at each step, and the budget browser tests pass at both sizes.

## Progress

- [x] Step 1 (December 29, 2026)
- [x] Step 2 (December 29, 2026)
- [x] Step 3 (December 29, 2026)

## Surprises & Discoveries

None yet.

## Decision Log

The owner asked for the first version to be built without waiting, and audited it on December 29, 2026.

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-29 | D20: "From now on" with nothing changed saves nothing, and the form says so | The API copies only what was changed, so later months would not change. The alternative was to close the form as if they had | - |
| 2026-12-29 | December 29, D26, after the audit: adding on the "Repeating items" page asks whether it starts this month too. Nothing is chosen at first. It does not ask while this month is not started, or for a yearly item of another month | The owner's choice. Both answers are usual, so neither is a safe guess | The row below |
| 2026-12-29 | D26: what is added on the "Repeating items" page never enters the current month, and the page says so | It starts with the next month started. To have it this month too, add it on the budget page. The alternative was to ask each time | - |
| 2026-12-29 | D21: a yearly item of another month is saved, and a message says when it comes | It is not in the month on screen, so it would look lost. The alternative was to refuse it here | - |
| 2026-12-29 | What repeats is kept apart from the items, with its own page | The owner chose it: a change for one month must not carry on, and something yearly can be stopped at any time | A "Repeats every month" mark on the item |
| 2026-12-29 | When editing, "Only this month" is chosen at first | It changes the least | - |
| 2026-12-29 | Day 31 is called "Last day" | That is what the API makes of it in every month, and it is what a person paid at the end of the month looks for | - |
| 2026-12-28 | The forecast lists and counts repeating items | Otherwise projected money left drops as soon as the month starts. The alternative was to show nothing until then | - |
| 2026-12-28 | Starting a month offers no choice of items | Excluding one afterwards takes one click and skips one month. The alternative was tick boxes on the start page | - |

## Outcomes & Retrospective

Built as planned. An independent review found that the page did not say that removing a repeating item ends it; it does now. Browser tests passed at both sizes with a stand-in sign-in. Not tried with a real sign-in or real data.
