# Credit-card frontend validation

**Scope:** Frontend-only implementation, 2026-11-15. Backend implementation and migrations are outside this change. Live API integration is pending the separately delivered backend.

## Implemented

| Requirements | Frontend evidence |
| --- | --- |
| CC-01 | Gated account overview, distinct server debt/credit/bills/estimates/unallocated money, other overdue obligations, recent purchases/payments and actions |
| CC-02 | Statement list, state/calendar filters, pagination and URL-based return context |
| CC-03 | Statement totals, separately labeled charges/installment portions, original purchase/plan links, payment history, explicit close review and separate allocation action |
| CC-04/05 | Plan list/details, server progress and schedule pagination; fully billed is distinct from paid |
| CC-06 | Reference-data card selection, single-currency zero-balance setup, calendar/timezone fields, optional limit, limit-only settings and metadata forms |
| CC-07 | Card expense controls, authoritative preview adapter, informational over-limit dialog, stale-response suppression, durable original-operation recovery, full expense badges and server lifecycle capabilities |
| CC-08 | Fixed-context same-currency statement payment, authoritative effects/allocation review, combined mutation adapter, separate existing-payment discovery/allocation and recovery |
| CC-09 | Current card obligations independent of activity date filters; card tiles separate debt from cash; mixed cash/card aggregate tiles replaced by individual cash-account positions |

The implementation uses existing authenticated/profile-complete routes and the same-origin token boundary. The server flag defaults off, and candidate API paths are unavailable at the proxy unless explicitly enabled. Fixture data is imported only by tests and Storybook.

Card operations retain exact payload/key in user-scoped tab storage before issuing a write; storage failure sends no request. A rejected retry does not discard an already uncertain operation. Successful writes refresh subscribed resources; allocation refreshes obligation/allocation reads without pretending to move money. Existing asset workflows retain their original DTOs.

## Local checks

Run the installed workspace CLI binaries when the pnpm launcher cannot verify/download its pinned release in the restricted network environment. No package-manager signature verification was disabled and no dependency files were changed.

- Passed repository ESLint, TypeScript across all four packages/apps, 51 web tests and 18 shared-component tests (69 total), Next.js production build and Storybook production build.
- Browser preview verification used an isolated headless system Chrome against built Storybook: overview, unavailable, empty card, closed statement, draft statement, installment details and fully billed plan at 320, 768 and 1440px (21 render checks). No page errors or horizontal overflow were observed.
- Automated axe WCAG A/AA checks passed on those seven compact previews. Desktop overview and compact statement detail screenshots were visually inspected.

Tests cover unavailable-versus-zero summaries, old overdue bills, authoritative totals despite item failures, fully billed terminology, gate behavior, billing calendar dates, duplicate-click protection, remount replay with identical key/payload, storage failure, rejected retry retention, credit-preview failure, Go back/Record anyway, no/exact limits, superseded preview responses, changed committed warnings, combined payment submission, allocation-only submission and mismatched nested resources. Existing finance/auth/API-boundary tests are also retained.

## Pending integration and release evidence

This is not a live-release or financial-reconciliation signoff. Reconcile the [candidate frontend contract](../contracts/credit-card-frontend.md) against published backend OpenAPI, including schedule/payment-preview routes, capability shapes, date/query names, PATCH/setup replay and error guarantees. Update adapter types and the schema snapshot before enabling the flag.

Then run real authenticated desktop/compact journeys and verify purchase, schedule, billing, closure, both payment balances, allocation and expense totals. Concurrent purchase/allocation/closure races, server rounding/calendar rules, overdue transitions, receipt expiration and corrections remain backend/integration responsibilities. Keyboard/screen-reader review of connected forms and deployed reconciliation also remain pending. Do not treat fixture accessibility checks or mocked form tests as evidence that the backend financial operations are complete.
