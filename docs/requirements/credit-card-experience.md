# SpendSense credit-card experience requirements

**Status:** Draft for implementation planning  
**Updated:** 2026-11-15  
**Scope:** Credit-card pages, navigation, purchase entry, and payment visibility  
**Release:** Extension after the current MVP; not part of MVP completion

## 1. Purpose

Help users answer these questions without reconstructing information from transaction history:

- How much do I owe on each card?
- How much credit is available?
- What payment is due next, and when?
- Which purchases and installments make up that payment?
- Which installment commitments remain in future periods?
- Which payments have already been recorded and assigned to statements?

The page structure was accepted in the current product discussion. Financial behavior below follows the supplied updated MVP PRD, section 18, and the adjacent backend proposal. Proposed backend contracts and unresolved policies are not treated as implemented features.

## 2. Sources and relationship to the MVP

- [Current frontend MVP PRD](../../spendsense-product-requirements.md).
- [Current deferred features](../../spendsense-future-features.md).
- [Backend credit-card proposal](../../../SpendSenseApi/docs/proposals/credit-card-installments.md), especially agreed behavior, frontend planning, and open decisions. This relative link requires the sibling SpendSenseApi checkout; it is not a bundled dependency.
- Updated MVP PRD supplied in the conversation: section 18 records the informational credit-limit decision and explicitly leaves the extension outside the committed MVP.

The existing local MVP PRD predates parts of the supplied update. This document records the extension requirements without replacing that PRD or resolving all backend design questions. The backend proposal's route examples and database design remain candidates until reviewed and published as an API contract.

## 3. Agreed product behavior

1. Support regular purchases and installment purchases on a credit card.
2. Recognize the full purchase amount as an expense on its purchase date. A 12,000 purchase in 12 installments records 12,000 of spending once, rather than twelve new expenses.
3. Show the next payment breakdown as eligible regular purchases plus billed installments, including installments from earlier purchases.
4. Record a payment from another owned account as a transfer. It does not create another expense.
5. Track an optional credit limit. Both regular and installment purchases consume credit for their full amount; actual payments release credit. Billing or allocating an installment does not release credit.
6. If a purchase would exceed a configured limit, show the projected total excess and offer **Go back** or **Record anyway**. Exceeding the limit alone must not cause a backend rejection.
7. **Go back** preserves the unsaved draft and persists no purchase. **Record anyway** submits the valid purchase through the normal idempotent operation.
8. No configured limit means no limit warning. Exactly reaching the limit does not generate an exceeded-limit warning.
9. Keep cash balances, card debt, statement obligations, and future commitments visibly distinct. Do not combine currencies without a separately approved conversion policy.

## 4. Navigation and page inventory

Keep primary navigation as Dashboard, Transactions, Accounts, Categories, and Settings, with the existing logout action. Reach cards through Accounts. Within a card, provide **Overview**, **Statements**, and **Installments** navigation.

Routes below are proposed frontend routes, not backend endpoints.

| Surface | Route | Approach |
| --- | --- | --- |
| Card overview | `/accounts/:id` | Extend existing account details for configured card accounts |
| Statements | `/accounts/:id/statements` | New page |
| Statement details | `/accounts/:id/statements/:statementId` | New page |
| Installment plans | `/accounts/:id/installments` | New page |
| Installment details | `/accounts/:id/installments/:planId` | New page |
| Card setup/settings | Existing account create/edit routes | Extend existing forms |
| Purchase entry | Existing transaction create/edit routes | Extend compatible expense forms |
| Card payment | Entry from statement details | Reuse the transfer form in a guided flow; exact route is an implementation choice |

All pages require authentication and a completed local profile. Backend authorization must validate ownership and nested resource relationships; a statement or plan ID must not grant access through an unrelated account URL.

## 5. Page requirements

### CC-01: Card overview

Display card name, currency, status, outstanding debt, card credit balance when applicable, optional credit limit, available credit, and over-limit state.

Separate these payment sections:

- **Next statement payment:** earliest unpaid closed statement, remaining amount, and due date.
- **Other unpaid or overdue statements:** make additional obligations discoverable so one next-payment card cannot hide them.
- **Estimated upcoming payment:** open-period estimate with its billing period, clearly labeled as changeable.
- **Unallocated payments:** money already transferred to the card but not assigned to a statement.

Provide recent purchases and payments, plus actions for Add purchase, Record payment, View statements, View installments, and Edit card. Available actions follow server capabilities and lifecycle rules.

**Acceptance:** users can distinguish total debt from the next bill, navigate to its breakdown, and see older overdue obligations. An unavailable summary never appears as zero debt.

### CC-02: Statements list

Display period, currency, statement total, remaining payment, due date, draft/closed state, payment state, and overdue indication. Offer filters for period and supported state values, with deterministic pagination for long histories. Exact query parameters and enums depend on the reviewed API.

Use text labels in addition to color. Draft amounts are estimates; closed statements are bills. Payment and overdue state must come from the server's documented rules.

**Acceptance:** opening a row reaches the correct statement detail, and returning preserves list filters and pagination. Empty, loading, and failed responses are distinguishable.

### CC-03: Statement details

Display billing period, closing date, due date, currency, statement total, allocated payments, and remaining payment. Group or label regular purchases and installment portions separately. Each item links to its original purchase and, when applicable, its installment plan.

Show payment history and provide Record payment. Provide allocation of an eligible existing payment as a separate action so users can assign money already moved without creating another transfer. Show partial payment progress when supported by the final allocation policy.

If statement closure is manual, expose the server-authorized close action with a review step; do not infer closure from the browser clock.

**Acceptance:** the server's statement items reconcile with its statement total; allocation and remaining amounts reconcile under the approved payment policy. Recording a payment updates the bill and both account balances without increasing expense totals.

### CC-04: Installment plans list

Display original purchase description/date, full amount and currency, installment count, billed progress, remaining scheduled amount, and next scheduled portion. Provide links to purchase and plan details. Group upcoming commitments by billing month where supported by the server.

Use **Fully billed** only for schedule completion. Do not label a plan paid off based solely on all portions having entered statements. Any paid-progress display requires a defined allocation model.

**Acceptance:** users can find active and fully billed plans and understand future scheduled commitments without interpreting them as new spending or an exact payoff balance.

### CC-05: Installment details

Display the original purchase, full amount, financing terms supported by the release, and complete schedule with sequence, amount, scheduled billing date/period, billed state, and linked statement when assigned. Paginate a long schedule if necessary while retaining server summary totals.

Render the server-generated schedule and rounding. Do not calculate an authoritative schedule in the browser. Expose only edits or cancellations explicitly supported by server capabilities.

**Acceptance:** scheduled portions sum exactly to the original purchase amount. Viewing or billing a portion creates no additional expense.

## 6. Existing screens to extend

### CC-06: Account setup and settings

- Discover the card account type from backend reference data; do not hardcode a type ID.
- Collect optional credit limit and approved billing settings, including billing timezone where required.
- Explain the applicable onboarding limitation before saving. Existing debt and existing plans need an approved import/onboarding policy.
- Display the projected credit state when changing a limit. Reducing a limit below debt is allowed and does not change debt.
- Keep transaction categories separate from account configuration.
- Preserve existing transactional/savings workflows and their multicurrency behavior.

### CC-07: Purchase form and transaction history

- Offer installment controls only for an expense on a configured card.
- Collect approved financing inputs and display a server-generated schedule preview beside the full purchase amount.
- For a configured limit, obtain authoritative credit impact for regular and installment purchases before saving; offer the agreed over-limit confirmation when applicable.
- Refresh previews after relevant account, amount, type, financing, or limit changes. Ignore stale responses and do not reuse confirmation for a changed draft.
- A failed preview leaves the draft intact and shows an unavailable result with retry; it must not imply zero available credit.
- Prevent duplicate submissions and reuse the original operation/key after an unknown outcome. Refresh affected views after successful replay.
- Show the full expense in history with an installment badge and plan link where applicable.
- Apply server restrictions to editing or deleting planned/billed purchases. Permitted debt-increasing expense edits use the same credit-impact warning behavior.
- If concurrent writes change credit impact, show the authoritative successful save result. Do not ask users to submit a successful purchase again.

### CC-08: Guided payment flow

- Enter from a closed statement with destination card and statement context fixed.
- Choose an eligible owned source account, exact amount, and payment date. Source and destination accounts must differ.
- Preview both balance effects and the intended allocation before confirmation.
- Persist transfer and allocation under the approved atomic API operation, or a separately documented recovery-safe workflow. Do not optimistically mark a statement paid.
- Distinguish a new payment from allocating an existing incoming transfer. Allocation alone does not move money or release additional credit.
- Preserve the payload/key on timeout or lost response and show an unknown outcome until reconciled. Claim no balances changed only after confirmed rejection or rollback.
- Discover eligible existing payments and their unallocated amounts through the backend.

Partial payments, overpayments, cross-currency payment eligibility, and automatic/manual allocation require the decisions in section 10 before final integration.

### CC-09: Dashboard and accounts list

- Add **Upcoming card payments** to the dashboard with card, currency, remaining statement amount, due date, and a direct statement link.
- Keep overdue obligations discoverable and estimates separately labeled.
- Extend account tiles to distinguish debt from cash and link to card details.
- Preserve full-purchase spending recognition in existing charts. Payment transfers and installment scheduling add no new income or expense.
- Do not let dashboard activity date filters hide lifetime card debt or change the actual next unpaid obligation. Label the differing time scopes.

## 7. Financial display and API requirements

- Serialize monetary amounts as exact decimal strings and respect currency precision. Use backend values for summaries, eligibility, schedules, and payment status.
- Never derive a financial summary by summing only one page of transactions, installments, or statement items.
- Preserve per-account/currency boundaries. Display currency codes where symbols are ambiguous.
- Distinguish timestamp instants from billing calendar dates. Show the card billing timezone where date interpretation matters.
- Use standard authenticated API conventions, documented errors, request IDs, and reviewed idempotency behavior.
- Existing DTOs reject unknown fields. Do not send proposed card fields until the deployed backend contract supports them.
- Document reference data, summaries, previews, plans, statements, closure, and payment/allocation operations in OpenAPI before network integration.
- Refresh balances, history, spending, schedules, statements, credit previews, and allocation views as affected by each successful mutation. An allocation-only change must not alter the ledger.
- Opening debt, refunds, reversals, deletion of allocated payments, and billed purchase edits require explicit lifecycle rules; do not silently treat them as ordinary adjustments or new income.

## 8. Experience and accessibility requirements

Each surface must provide loading, empty, validation, unavailable/error, and stale/conflict states where applicable. Preserve draft values after recoverable errors and maintain list context on return navigation.

Support desktop and compact layouts with readable alternatives to wide tables. Use visible and programmatic labels, keyboard-operable controls, managed dialog/error focus, and accessible announcements for preview and payment results. Use text alongside status colors.

Use **Outstanding debt**, **Statement payment**, **Estimated upcoming payment**, **Unallocated payment**, and **Fully billed** consistently. Do not present tracked amounts as a bank-certified minimum payment or a guarantee of avoiding interest.

## 9. Implementation dependencies and delivery order

1. Resolve the blocking product decisions and publish shared API contracts with fixtures and capability rules.
2. Design card overview and statement details first, including empty/error/mobile states. Build isolated previews against clearly identified mock data while APIs are pending.
3. Deliver backend card foundation and account settings, then integrate card overview.
4. Deliver purchase previews and atomic purchase/plan/schedule creation; integrate purchase entry, history, and installment pages.
5. Deliver statement lifecycle and item queries; integrate statement list/detail and next-payment summaries.
6. Deliver recovery-safe payments and allocation; integrate guided payment and existing-payment allocation.
7. Integrate dashboard obligations and complete release validation.

Keep incomplete card workflows unavailable in the live product. Do not enable debt creation for users before they can reliably inspect billing obligations and record payments. No implementation or schema migration is authorized by this document alone.

## 10. Decisions still required

The page structure and informational limit-warning behavior are agreed. The following remain planning decisions inherited from the backend proposal:

| Decision | Candidate direction; not yet approved |
| --- | --- |
| Statement scope | Full statements and payment allocations rather than forecast-only tracking |
| Initial financing | Monthly fixed-count interest-free installments |
| Card currencies | One active currency per card initially; existing asset accounts remain multicurrency |
| Billing calendar | Confirm close-day boundary, due-date rule, timezone, and first-installment selection |
| Schedule rounding and limits | Define remainder allocation, allowed count, and calendar bounds |
| Statement closure | Explicit backend operation initially; define who/what triggers it |
| Payment allocation | Manual allocation to closed statements; define partial payment, overpayment, and prepayment behavior |
| Payment currencies | Define whether initial payments require matching currencies or support recorded FX |
| Existing debt and plans | Candidate zero-balance-only onboarding until migration/import behavior is designed |
| Corrections | Define refunds, reversals, late corrections, cancellations, and billed/planned purchase edits |
| Settings and lifecycle | Define calendar changes, account closure, currency deactivation, and allocated-payment edits/deletion |
| Safe setup retries | Define account-creation idempotency or equivalent recovery |
| Rollout | Define release audience, gating, and ownership of statement operations |

## 11. Acceptance and release checks

- A 12,000 purchase in 12 installments creates one 12,000 expense; the next bill includes only the eligible installment plus other eligible charges.
- A 20,000 configured limit with that purchase from zero shows 8,000 available; a subsequent 1,000 payment increases availability to 9,000.
- An over-limit preview offers Go back and Record anyway. Go back persists nothing; Record anyway records the purchase once.
- No configured limit and an exact-limit purchase produce no exceeded-limit warning. Already-over-limit cards show the total projected excess.
- Concurrent purchases may both succeed; summaries and save results remain authoritative and replay never duplicates a purchase.
- A payment affects both accounts once, does not increase expenses, and updates statement allocation under the agreed policy. Allocating the same money again is prevented by the backend.
- Lost responses preserve recovery information; the UI does not falsely claim that no money moved.
- Closed-statement amounts, allocations, and remaining payments reconcile. Estimates remain visually distinct from closed bills.
- Fully billed plans are not presented as paid off without a supported payment attribution model.
- Users cannot access another user's card, statement, plan, or payment by changing IDs, including mismatched nested routes.
- Money precision, schedule rounding, billing boundaries, overdue transitions, and lifecycle restrictions pass backend and integration checks after their policies are approved.
- Main journeys pass authenticated browser checks at desktop/mobile widths and keyboard/screen-reader review.
- Existing account, category, transaction, transfer, and dashboard workflows retain their accepted behavior.
- Deployed end-to-end financial reconciliation passes before the extension is considered complete.
