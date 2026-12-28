# SpendSense frontend

Next.js web app and design system for a personal finance app. The API is a separate project. This file is a map: keep it under 100 lines and put details in the linked documents.

## Where things are

| Path | What it is |
| --- | --- |
| `apps/web` | The product. Read [its own guide](apps/web/AGENTS.md) before writing Next.js code. |
| `apps/storybook` | Component documentation |
| `packages/design-tokens` | Colors, type and spacing |
| `packages/financial-components` | Theme and shared components |
| [README](README.md) | Setup, routes and testing |
| [Design rules](design-system/) | Design, responsive behavior and accessibility |
| [How to write a plan](docs/PLANS.md) | When a plan is needed and what goes in it |
| [Plans](docs/exec-plans/) | `active/` for work in progress, `completed/` for finished work |

`docs/plans/` holds older plans, for reference only.

## Before changing code

1. Check [docs/PLANS.md](docs/PLANS.md) to see whether the change needs a plan.
2. If it does, draft it and get the owner's agreement on the intent before writing code.
3. Update the plan while building.

## Ask the owner first

- Changing a business rule or a financial calculation
- Changing sign-in or the server boundary to the API (`apps/web/lib/auth`, `apps/web/proxy.ts`, `apps/web/app/api`)
- Weakening, skipping or deleting a test
- Changing the checks themselves: workflows, lint settings, `scripts/` or `.githooks/`
- Refactoring that was not part of the agreed work

Exception: in a run the owner started with `/work-unattended`, do not stop for this list or for "Stop and ask" below. Take the simplest option an agreed task needs, record it in the run's decision log for the owner to audit, and leave the PR unmerged. Weakening a test or the checks is never allowed this way.

## Checks

Run `./scripts/verify`. It checks typos, ESLint, TypeScript and the unit tests, and says how to fix what failed. It also runs before every push; never skip it with `git push --no-verify`. In a new clone, run `./scripts/setup-hooks` once.

The Playwright tests in `apps/web/e2e` are separate. They need a running app and a test user; see the README.

Report what you ran and the result. Do not say something works if you did not run it.

## Pull requests

- Keep each one under 800 changed lines (`./scripts/pr-size origin/main`). Split larger work into a stack of about four small PRs, each built on the one before, and say where each one sits.
- When a check asks for a plan, put the plan file's path in the PR description.
- Two agents review every PR. Fix or answer each comment before merging. [How the checks work](scripts/README.md).

## Long runs

When you carry out an agreed plan with several steps by yourself:

- Start on your own branch with `verify` passing. Do one step at a time, with its tests, and commit only when `verify` passes.
- Keep the plan's Progress and Surprises sections current, so another session can continue.
- Finish with `./scripts/verify-full`, then have a second agent review the changes against the plan. Report anything that was not run.
- Stop and ask when the same check fails after three different fixes, when the plan's intent turns out to be wrong, or when you need something from "Ask the owner first" that the plan does not mention. If nobody can answer, leave that step undone, write down why, and continue only with steps that do not depend on it.

## Code rules

- Business rules belong to the API. Show what it calculates instead of calculating it again. For example, the card forms ask it for the closing and due dates.
- Do not add a new copy of a rule. If you find one, report it.
- Reuse the shared components and design tokens before creating new ones.
- Do not add an abstraction before it is needed.
- Money stays a decimal string, never a floating-point number.
