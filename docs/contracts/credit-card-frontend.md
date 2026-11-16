# Credit-card frontend integration contract

**Status:** Provisional frontend adapter; not a published backend contract.  
**Updated:** 2026-11-15

The frontend is implemented against the shapes in [`models.ts`](../../apps/web/lib/credit-cards/models.ts) and the routes in [`api.ts`](../../apps/web/lib/credit-cards/api.ts). Keep `CREDIT_CARD_EXPERIENCE_ENABLED=false` until those are reconciled with the backend's published OpenAPI and authenticated integration passes. The legacy OpenAPI snapshot is intentionally unchanged; it does not claim these operations exist.

The user approved the recommended initial scope: full statements, monthly interest-free installments, one active currency per card, zero-balance onboarding, explicit closure, manual partial allocations, same-currency payments and blocked unsupported corrections. Backend implementation is being done separately. Calendar details, schedule/count limits, capability fields, errors and receipt retention must still be verified against that implementation.

## Routes and response shapes

All paths below are relative to `/v1`. Reads use `data` envelopes unless marked as paginated. Lists use `{ data: T[], pagination: { limit, offset, has_more } }`. All monetary values are exact decimal strings; `decimal_places` and `currency_code` accompany monetary read models. Billing dates are `YYYY-MM-DD`; ledger instants include offsets/UTC. Resource IDs remain numeric, following the existing API.

| Path | Frontend expectation |
| --- | --- |
| `GET accounts/{id}/credit-card-summary` | `CardSummary`, including earliest unpaid closed bill, other unpaid bills, nullable open estimate, unallocated money, authoritative credit/debt and action capabilities |
| `GET accounts/{id}/credit-card-settings` | `CardSettings` with version and billing timezone |
| `POST accounts` | Existing account create plus `credit_card_settings`; atomic zero-balance card configuration; idempotency/replay support required |
| `PATCH accounts/{id}/credit-card-settings` | Limit-only `{ credit_limit: string | null, expected_version }`, returning updated settings |
| `PATCH accounts/{id}` | Card metadata only `{ name, alias }`; never changes configured card type; recovery-safe replay support required |
| `POST accounts/{id}/credit-impact-preview` | Regular expense preview, returning `PurchasePreview` with empty schedule |
| `POST accounts/{id}/installment-preview` | Financed expense preview, returning the same credit impact plus authoritative full schedule |
| `POST transactions` / permitted `PATCH transactions/{id}` | Full expense plus optional installment plan; `CardTransaction` result with committed impact/warnings; replay-safe mutation contract required |
| `GET accounts/{id}/installment-plans` | Paginated `InstallmentPlan`; `status=active|fully_billed` when filtered |
| `GET installment-plans/{id}` | `InstallmentPlan` including owning account, purchase and server progress totals |
| `GET installment-plans/{id}/installments` | Paginated `SchedulePortion` with server sequence, dates, amounts and statement references |
| `GET accounts/{id}/statements` | Paginated `Statement`; frontend filters `status=draft|closed`, `period_from`, `period_to`, `limit`, `offset` |
| `GET statements/{id}` | `Statement`, including owning account, versions, status, payment totals and capabilities |
| `GET statements/{id}/items` | Paginated `StatementItem`, containing original purchase and optional plan references |
| `GET statements/{id}/payments` | Paginated `PaymentAllocation`, including a transaction ID to resolve the whole transfer through the existing transaction-detail route |
| `POST statements/{id}/close` | `{ expected_version }`; atomic closure, no browser-derived eligibility |
| `POST statements/{id}/payment-preview` | Authoritative source/card balance effects and intended allocation; `PaymentPreview` with statement version |
| `POST statements/{id}/payments` | Atomic transfer and allocation; `{ source_account_id, amount, transfer_date, description, expected_version }` |
| `GET accounts/{id}/unallocated-card-payments` | Paginated `EligiblePayment` with remaining allocatable destination amounts |
| `POST statements/{id}/payment-allocations` | `{ transfer_id, amount, expected_version }`; allocation only, with no ledger write |

The separate schedule-page and payment-preview routes are frontend requirements beyond the proposal's original route table. If the backend instead embeds schedules or provides previews elsewhere, adapt this module. Do not enable the flag simply because some endpoints return 200.

Purchase preview input currently uses `{ currency_id, amount, purchase_date, expected_settings_version }`, with optional `transaction_id` for edits and `installment_count`/`first_billing_date` for financing. The installment creation input uses `installment_plan: { installment_count, first_billing_date, expected_settings_version }`. Preview field names must be reconciled with final OpenAPI. Previews are read-only POST operations and do not need an idempotency key.

## Required semantics

- Reference data identifies cards with the candidate machine category `credit`; no type ID is hardcoded. Reconcile the category code and configured-card identification with the backend.
- Summaries never use missing values as zero. No configured limit has null limit/availability/excess and null `is_over_limit`. No next bill is null, distinct from a bill whose remaining amount is zero.
- `CardSummary.capabilities` explicitly reports `add_purchase` and `edit_settings`. Statement capabilities explicitly report `close`, `record_payment` and `allocate_payment`. Each capability has `{ allowed, reason? }`.
- Transaction and whole-transfer detail responses provide `{ edit, delete }` capabilities for card-linked records. Missing card mutation capabilities disable the controls. Planned/billed purchase and allocated-payment correction policies stay authoritative on the server.
- An over-limit preview returns nonblocking `credit_limit_exceeded`. Saving uses the normal payload/key, without an override flag. Save/replay returns committed impact, even when it differs from preview; fresh summary reads report the current balance.
- Preview and creation use the full purchase amount for credit impact. Schedule rows, statement closure and allocation create no spending. Payment transfers are excluded from expense totals.
- The summary's unpaid list must not omit additional obligations because only one next bill is shown. If the backend pages those obligations, extend the frontend adapter/view to expose that pagination before enablement.
- Current dashboard obligations are read independently of activity date filters. This frontend uses per-card summary reads to isolate failures; a backend aggregate endpoint can replace them later without changing time scopes.
- Billing schedule/status/overdue rules are backend-owned. The frontend displays date-only fields without shifting them to the browser timezone. It does not close statements from a timer or infer payment status from its own clock.
- Backend authorization must validate ownership and nested relationships for every operation. The frontend also checks returned plan/statement account IDs against the URL before rendering details; this check is not an authorization boundary.

## Recovery and concurrency

Card setup, purchases, settings, closure, payments and allocation send `Idempotency-Key`, including candidate PATCH operations. Confirm every operation's idempotency scope and replay behavior. If the backend uses versions rather than receipts for a settings edit, add a documented read/reconcile workflow before enabling that form.

Before issuing a write, the frontend persists the exact payload and key in tab-scoped session storage under local user and operation scope. If storage fails, it sends no request. Unknown outcomes lock the original intent; retry sends exactly the same payload/key. Navigating/reloading the same tab retains recovery. Closing the tab loses this storage; backend receipt lookup and retention need an operational recovery policy before production release.

Only documented rejection statuses on an initial request clear recovery. A failed retry of an already uncertain operation retains recovery even if that retry returns an authentication/validation error: such an error does not prove the original write failed. Idempotency conflicts also retain the original operation. Successful writes are never repeated merely because subsequent refresh/navigation fails.

409 version/allocation/lifecycle conflicts refresh relevant card reads for another review. Statement reloading retains mounted payment draft values. Changes to preview inputs/settings invalidate warning acknowledgement; pending previews supersede stale responses. Backend writes must still serialize allocation/closure races and prevent over-allocation.

## Enablement checklist

1. Obtain published backend OpenAPI, errors, reference codes, bounds, capabilities and shared fixtures; reconcile every row above and update the local schema snapshot/types.
2. Verify creation/PATCH/close/allocation replay support and receipt expiration/reconciliation, not merely duplicate-click protection.
3. Verify authoritative settings-limit projection expectations and allowed metadata/lifecycle edits. The current settings form supports limit-only changes and labels its exact current-balance projection as an estimate.
4. Run authenticated journeys against the real test backend: setup, regular/financed purchases, closure, partial/final payment, excess incoming transfer, existing-payment allocation, ownership failures, conflicts and lost responses.
5. Reconcile expenses, both account balances, credit availability, closed bills and future commitments through independent API reads. Verify concurrent writes and server schedule rounding/billing boundaries.
6. Complete keyboard/screen-reader and deployed acceptance. Only then set the server flag true for the agreed audience. Keep existing card history, obligations and recovery/payment access available during any later rollback; the initial all-off flag is not a post-launch debt-access rollback strategy.

Storybook stories under **Credit cards / Experience** are explicitly mocked read-only previews. Product screens never import fixture data. Backend deployment and real financial integration have not been validated by the frontend unit tests.
