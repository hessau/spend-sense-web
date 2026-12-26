# Credit card frontend/backend contract

Updated: 2026-11-16. Implementation and authenticated local acceptance are verified in the [validation record](../validation/credit-card-frontend.md). Production deployment was not performed. The flag defaults off; normal environment files remain unchanged. Enable it deliberately for the intended environment after following the release runbook.

## Sources and boundaries

Backend HTTP DTOs and generated OpenAPI define the wire contract. [`wire.ts`](../../apps/web/lib/credit-cards/wire.ts) describes those responses; [`normalize.ts`](../../apps/web/lib/credit-cards/normalize.ts) maps them into frontend display models. [`api.ts`](../../apps/web/lib/credit-cards/api.ts) owns the actual requests. The [OpenAPI snapshot](../../apps/web/lib/api/openapi.json) is exported from the Rust documentation type without starting the API or running migrations.

Reference IDs are discovered, never hardcoded. Money stays in decimal strings. Currency precision comes from matching currency ID/code in reference data, with owned account-position metadata as the fallback for retired historical currencies. Missing metadata or money is an error, not zero or a guessed precision. Billing dates are calendar dates in the card's timezone; ledger dates are offset-bearing instants.

All product reads/writes pass through the same-origin authenticated proxy. Tokens stay server-side. The server-only feature flag gates both product screens and card-specific proxy routes. Fixtures are confined to tests and Storybook.

## Implemented routes

Paths are relative to `/v1`. Ordinary results use `{ data }`; paginated results add `{ pagination: { limit, offset, has_more } }`.

| Route | Actual input/output and frontend behavior |
| --- | --- |
| `POST accounts` | One zero-opening currency, `credit_card_settings`, durable `Idempotency-Key`; existing atomic backend setup. |
| `GET accounts/{id}/credit-card-summary` | Maps `signed_balance`, `total_debt`, `card_credit`, `next_payment`, `unallocated_payment_total` to display names. Unpaid/overdue counts and totals remain authoritative and complete. |
| `GET/PATCH accounts/{id}/credit-card-settings` | PATCH uses `{ credit_limit: string|null, expected_version }`. Calendar edits remain unsupported. PATCH has version protection, not a durable replay receipt. |
| `POST accounts/{id}/credit-impact-preview` | `{ currency_id, amount, transaction_id? }`; no purchase date or settings version. |
| `POST billing-schedule-preview` | `{ closing_date, due_rule }`. Returns `closing_day`, `due_rule` and three `cycles` of `closing_date` and `due_date`. An invalid rule returns 400 with a `due_rule` message to show in the form. |
| `POST accounts/{id}/installment-preview` | `{ currency_id, amount, transaction_date, installment_count, first_billing_date?, expected_settings_version }`. `installments` is normalized into the view's schedule. |
| `POST transactions` | Full-price expense with optional `installment_plan`; stable operation key. Response plan identity is `installment_plan.id`, not a top-level wire `installment_plan_id`. |
| `GET accounts/{id}/installment-plans` | Paginated status/count/purchase data. List tiles do not invent detail-only progress or purchase dates. |
| `GET installment-plans/{id}` | Complete embedded schedule of at most 120 portions. No standalone `/installments` request. Detail pagination slices this complete schedule locally. |
| `GET accounts/{id}/statements` | Supported `status=draft|closed`, `limit`, `offset`. Unsupported frontend calendar filters were removed. |
| `GET statements/{id}` | Draft `remaining_payment` and `payment_status` remain null; closed bills retain settlement values. |
| `GET statements/{id}/items` | Keeps `statement_id` and `statement_version`. Draft IDs may be null; display identity uses original purchase/plan/portion references. |
| `POST statements/{id}/close` | `{ expected_version }`; mixed item/detail snapshots disable actions until refreshed. Existing lifecycle/version idempotency applies. |
| `POST statements/{id}/payment-preview` | New read-only route: `{ source_account_id, amount, transfer_date }`; no operation key or statement-version input. Returns exact source/card balances after, intended allocation, bill remainder after, currency metadata, statement version and calculation time. |
| `POST statements/{id}/payments` | `{ source_account_id, amount, transfer_date, description?, notes? }`; durable key. No `expected_version`. Creates transfer plus allocation atomically. |
| `GET statements/{id}/payments` | Allocations contain `transfer_id`, `amount`, `created_at`. Visible-page transfer lookups resolve transaction links/date; one failed lookup does not hide allocated amounts. |
| `GET accounts/{id}/unallocated-card-payments` | Uses actual `transfer_id`, `transfer_date`, `unallocated_amount`; no fabricated description or transaction ID. |
| `POST statements/{id}/payment-allocations` | `{ transfer_id, amount }` plus durable key; no `expected_version`, and no new ledger movement. |

The backend also supports installment forecasts; this integration does not add a new forecast screen.

## Summary, capabilities and schedules

Card capabilities use `record_purchase` and `edit_credit_limit`; display models map those to purchase/settings actions. Capability explanations map `blocked_reason` to display `reason`. Missing capabilities disable actions or fail validation, never grant permission.

The overview/dashboard show authoritative unpaid/overdue counts and totals, the earliest unpaid closed bill (including older overdue bills), a separate open estimate, and a link to paginated closed statements. They do not pretend one statement page contains all obligations. Activity-date filters do not filter current obligations. No configured limit stays null.

Plan detail derives billing progress from `billed_statement_id` in the server's complete schedule and sums remaining principal using integer minor units. This is billing progress, not payment progress. The schedule is checked for sequence, count and exact conservation of purchase amount.

Card financial correction controls remain blocked in this release. The backend does not expose the transaction/transfer capability contract needed to enable those controls safely. Name/alias saving is unavailable until metadata recovery and concurrency behavior is specified. No billing-calendar/currency correction flow was added.

## Payment preview and commit

Preview uses one PostgreSQL repeatable-read, read-only transaction. It verifies ownership, active self-person/account/currency positions, different source/card accounts, a non-card source, amount precision, a closed bill, and amount no greater than the remaining bill. Negative source balances retain the existing transfer policy. It calculates exact decimal source-minus, card-plus and bill-minus amounts.

Preview creates no transfer, movement, allocation, receipt or statement update. It reserves nothing and holds no write locks for browser review. The real payment revalidates under existing locks. An intervening payment may invalidate review; committed/current balances may differ from preview. Refresh after successful writes/replays and review conflicts again.

## Recovery

Setup, purchases, combined payments and allocations retain their exact payload/key in user-scoped tab storage before the request. A failed storage write sends no network mutation. Unknown outcomes retry the original operation; changed intent is not substituted. Authentication/rejection after an uncertain first attempt does not prove it failed. Closing retains the existing explicit reviewed-version/lifecycle retry semantics.

Limit PATCH uses a separate reconciliation hook. After an uncertain result, read current settings. Matching desired limit resolves as confirmed current state, without claiming an original replay receipt. An unchanged reviewed version permits explicit reviewed resubmission; a changed version/value requires user review and cannot be overwritten with the original version. No-op and null clearing are supported. Storage failures retain recovery and block untracked writes.

Tab closure loses local recovery; backend receipt retention/operational recovery and a post-launch debt-access rollback policy still require deployment acceptance. The current all-off flag is an initial release gate, not an approved rollback strategy for already recorded debt.

## Regeneration and verification

From `SpendSenseApi`, export OpenAPI without a database:

```sh
SPENDSENSE_OPENAPI_OUTPUT="$PWD/../SpendSense/apps/web/lib/api/openapi.json" cargo test -p spendsense-http docs::export_tests::export_openapi_without_database --locked
```

Backend `frontend_contract_fixtures_match_serialized_responses` checks the backend examples against routed serialized DTOs. Copy `SpendSenseApi/docs/fixtures/credit-card-contracts.json` to `SpendSense/apps/web/test/fixtures/credit-card-contracts.json` after an intentional contract change and verify the copies match. Frontend contract tests consume that committed copy, so standalone frontend CI does not depend on a sibling checkout. A fixture copy is not authenticated integration evidence.

See [validation](../validation/credit-card-frontend.md) for observed checks and remaining release gates.

## Recurring payment due rules — 2026-11-17

New setup requests send `credit_card_settings.due_rule` as either `{"type":"days_after_close","days":15}` or `{"type":"day_of_month","day":5,"month_offset":1}`. Existing closing_day/timezone/limit fields remain. Legacy offset-only create requests are accepted, but both/neither representations are rejected. Response due_rule is always present; legacy due_days_after_close is null for fixed mode. The frontend adapter validates the union and supports an old offset-only response during compatibility reads.

Offset mode uses 1–90 calendar days. Fixed mode uses day 1–31 and explicit closing/following month (0/1), clamping short months and recovering the configured day afterward. Same-month configurations must remain strictly after close in February too: closing_day<=27 and due day>closing_day. No weekend/business-day adjustment is implied. Setup fields retain independent drafts, preview three cycles and submit the rule rather than a computed date gap. Existing card calendar changes remain unavailable; limit-only PATCH is preserved.

Deploy the compatible backend/schema and frontend together. A private backup preceded local activation on 2026-11-17; startup applied migration 20261117000000 and readiness returned 200. Once fixed-mode rows exist, an old backend/frontend is not a safe rollback target. Preserve original create receipts; offset normalization uses the old tuple, and fixed settings use an additional compatible snapshot format. Production activation is outside this local task.
