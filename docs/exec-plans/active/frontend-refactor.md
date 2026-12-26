# Frontend refactor: one folder per feature

**Status:** Draft; the structure is agreed, the order of work is proposed
**Updated:** December 26, 2026

## Purpose

Make each feature easy to change without breaking the others, and stop the frontend from repeating the backend's rules. This page is the map. Each slice gets its own short plan when it is about to start, using what the previous one taught us.

## Target structure

All of this lives in `apps/web`.

| Part | Holds | May import |
| --- | --- | --- |
| `app/` | Pages; combines features when a screen needs two | Features, shared |
| `features/<name>/` | `screens` (display), `api` (backend calls), `logic` (form state and preparing data) | Shared, never another feature |
| `shared/` | Code that two or more features really use | Design system |

## Slices, in order

Slices 1 to 6 change no behavior.

| # | Slice | Why here | Main work |
| --- | --- | --- | --- |
| 1 | [Transactions and transfers](transactions-feature.md) | Largest file, and the first trial of the structure | Split `transactions.tsx` and `transfers.tsx`; add the import rule |
| 2 | Categories | Small and independent; confirms the pattern is easy to repeat | Split `categories.tsx` |
| 3 | Credit cards | Its API calls are already in one module | Move `components/finance/credit-cards` and `lib/credit-cards`; share the retry handling that account setup also uses |
| 4 | Accounts and account setup | Uses card screens, so cards must move first | Split `accounts.tsx` and `onboarding-account.tsx`; pages combine accounts with cards |
| 5 | Dashboard and profile | They combine or support the other features | Split `dashboard.tsx`; separate the profile form from `workspace.tsx` |
| 6 | Finish the shared code | Only possible when nothing depends on the old folder | Move what is left of `shared.tsx` and `workspace.tsx`; remove `components/finance`; apply the import rule everywhere |
| 7 | Generated API types | Easier once each feature has its own API part | Generate types from the API's OpenAPI file; replace the ones maintained by hand |
| 8 | Remove repeated rules | Needs a backend change first | Use the API's due-date preview; delete the calculations in `dates.ts` |

Slice 8 depends on the backend offering a due-date preview. That work is planned in the API project.

## Rules for every slice

- Add missing tests for current behavior before moving code.
- Move code without improving it at the same time. Record improvements for later.
- Split it into a stack of small PRs, each under about 800 changed lines, not counting code moved without edits. Each one passes `verify`. Until GitHub is connected, use commits of that size.
- Finish one slice, including review, before starting the next.
- Do not mix a new feature into a refactor slice.

## How we know it works

- Existing tests pass with only import paths changed, in slices 1 to 6.
- The import rule fails when one feature imports another.
- After slice 6, `components/finance` no longer exists.
- After slice 7, an incompatible change to the API's response makes the type check fail.
- After slice 8, the due-date rule exists only in the backend.

## Progress

- [x] Agree on one folder per feature (December 24, 2026)
- [x] Write the plan for slice 1 (December 24, 2026)
- [ ] Slices 1 to 7
- [x] Slice 8 (December 26, 2026): the card forms use `POST /v1/billing-schedule-preview`, and the calculations in `dates.ts` are gone

## Surprises & Discoveries

- Credit card code and the other screens import each other, which decides the order: cards before accounts.
- 17 files use `workspace.tsx` and 15 use `shared.tsx`, so they move last.

## Decision Log

| Date | Decision | Why | Replaces |
| --- | --- | --- | --- |
| 2026-12-26 | Do slice 8 before the others | It does not depend on the new folders, and a second copy of a payment rule is the bigger risk | The order in the table |
| 2026-12-26 | When the dates cannot be loaded, the form keeps what was typed, offers to load them again and does not save | Saving a rule nobody checked could create a card with a wrong schedule | - |
| 2026-12-24 | Write each slice's plan just before starting it | Later plans should use what earlier slices taught us | - |
| 2026-12-24 | Move the shared files last | Moving them first would touch almost every screen at once | - |

## Outcomes & Retrospective

To be filled in when done.
