# Repeating items in the budget

**Status:** Built; waiting for the owner's audit and merge
**Updated:** December 28, 2026

## Purpose

A person plans rent or salary once and finds it in every new month. This is slice 3 of the budget. The rules are in the API project's `docs/exec-plans/active/budget-repeating.md`. The API decides what is copied and on which day; these pages only show it.

## Scope

**Included**

- "Repeats every month" in the form that adds and edits an item
- A mark on the items that repeat
- On the Start this month page, the items that starting will add

**Not included**

- Other rhythms, an end date, and choosing which items to copy when the month starts

## Steps

One PR, built on slice 2's last one. The API's PRs merge and deploy first, because the API refuses a field it does not know.

## How we know it works

- An item added with the box ticked is sent with `repeats: true` and shows the mark. Editing it can take the mark off.
- Before a month starts, its page lists each repeating item with its day and amount, and saves nothing.
- `./scripts/verify` passes, and the budget browser tests pass at both sizes.

## Progress

- [x] Build it (December 28, 2026)

## Surprises & Discoveries

None yet.

## Decision Log

The owner asked for this plan to be written and built without waiting, so every decision here is open to audit.

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-28 | D2: "repeats" is a mark on the item | One tick box, and a change made this month is what the next one gets. The alternative was a separate page of templates | - |
| 2026-12-28 | D8: the forecast lists and counts repeating items | Otherwise projected money left drops as soon as the month starts. The alternative was to show nothing until then | - |
| 2026-12-28 | D9: starting a month offers no choice of items | Excluding a copy afterwards takes one click and skips one month; removing it also ends the repetition, and the page says so, and the page stays short. The alternative was tick boxes on the start page | - |
| 2026-12-28 | The form says that excluding skips a month | It is the one rule a person cannot guess | - |

## Outcomes & Retrospective

Built as planned. An independent review found that the page did not say that removing a repeating item ends it; it does now. Browser tests passed at both sizes with a stand-in sign-in. Not tried with a real sign-in or real data.
