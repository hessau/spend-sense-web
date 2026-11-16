# Credit-card implementation plan

**Status:** Proposed; product policies and API contracts still require review.  
**Prepared:** 2026-11-15  
**Scope:** Post-MVP extension covering CC-01–CC-09. This plan does not authorize application code changes or migrations.

Source of truth: [experience requirements](../requirements/credit-card-experience.md). Backend dependency: [draft proposal](../../../SpendSenseApi/docs/proposals/credit-card-installments.md), available only with the sibling checkout. Endpoint examples in that proposal remain provisional.

## 1. Implementation approach

Build the experience in stages behind a release gate, then enable the complete purchase → billing → payment journey together. Do not expose card setup or debt creation to live users while statement visibility and reliable payments are incomplete. Read-only design previews can proceed earlier in Storybook with explicitly labeled fixtures.

Keep the existing ledger responsible for money movement. A purchase creates one expense for its full amount; an installment schedule creates no ledger entries; a payment is a transfer; allocation changes statement payment tracking only. All financial summaries, schedules, eligibility, and lifecycle decisions come from the backend.

Retain the existing Next.js route wrappers, client finance screens, MUI components, and same-origin API boundary. Add focused card modules instead of expanding the already substantial account/transaction components into one combined implementation. No new global state/query library is required initially.

## 2. Current architecture and gaps

| Existing area | Reuse | Required change |
| --- | --- | --- |
| `apps/web/app/(protected)` and `components/finance/workspace.tsx` | Session/profile gating and reference-data context | Card pages stay within the same protection; backend independently checks ownership and nested relationships |
| `components/finance/accounts.tsx` | Setup/edit, account history, lifecycle controls | Branch configured cards into dedicated settings and overview; preserve asset account behavior |
| `components/finance/transactions.tsx` | Expense inputs, list/detail, submit lock, in-memory logical submissions | Add financing/credit previews, persistent recovery, plan links, capability-based mutation controls |
| `components/finance/transfers.tsx` | Transfer review and user-scoped session-storage recovery pattern | Extract reusable input/review pieces; statement payments use a dedicated orchestrator and reviewed atomic API |
| `components/finance/shared.tsx` | Resource states, field errors, stale-response suppression in `useResource` | Add explicit preview state and coordinated financial refresh; preserve stale/unavailable distinctions |
| `lib/finance.ts` | Exact decimal validation/display, `LogicalSubmission`, safe internal return paths | Shared recovery support and billing date-only formatting; current helpers use browser-local dates for ledger instants |
| `lib/api/models.ts` and `openapi.json` | Existing DTO/envelope conventions | Add reviewed schemas without sending proposed fields to an older backend |
| `app/api/backend/[...path]/route.ts` | Token forwarding, mutation-origin checks, no-store, idempotency/request-ID handling | Extend endpoint allowlist only for approved routes; forward any concurrency headers required by the final contract |
| `components/finance/dashboard.tsx` | Current balances and period activity | Separate current card obligations from activity dates and cash totals |
| Shared financial components and Storybook | Existing theme, amounts, panels, responsive conventions | Add stories and only promote components to the package when they are reusable |

Important limitations found in the current code:

- Transaction creation retains an unknown operation in component memory; transfers also persist it in tab-scoped session storage. Card purchases need recovery across navigation/reload, not just repeated submit clicks.
- `ReferenceData.refresh()` reloads reference data, not every mounted financial resource. Its success banner currently claims financial information is up to date before those reloads finish. Card integration must coordinate refresh and make success copy accurate.
- Account creation currently has no recovery-safe idempotency flow. A submit lock alone cannot resolve a lost response without duplicate card risk.
- The proxy currently rejects all proposed card endpoints. New client functions alone will not make integration work.
- Existing authenticated browser acceptance is still recorded as incomplete in [frontend validation](../../frontend-validation.md). Keep that MVP work distinct from extension completion.

## 3. Decisions and contract gate

Resolve these together with product/backend before final integration. Recommendations below are proposals, not accepted defaults.

| Decision | Recommended starting scope | Needed by |
| --- | --- | --- |
| Statement model | Full statements, frozen closed items, explicit payment allocations | All card summaries and payment design |
| Financing/currency/onboarding | Monthly fixed-count interest-free plans, one active card currency, zero-balance-only setup | Account and purchase contracts |
| Billing calendar | Explicit card timezone; define closing-day inclusion, short-month handling, due-date rule, first eligible installment and permitted override | Preview, schedule, closure |
| Precision/bounds | Server-generated exact schedule; explicitly choose remainder distribution, count range and calendar bounds | Preview and plan pages |
| Closure ownership | Explicit backend close operation initially; identify authorized actor and missed-close handling | Statement lifecycle and operational release |
| Allocation | Manual allocation to closed statements; partial payments supported; define eligible transfers and concurrency rules | Statement/payment API |
| Overpayments/prepayments/FX | Initially matching-currency payments; combined payment capped to remainder; separately recorded excess stays unallocated | Payment review and recovery |
| Corrections/lifecycle | Block unsupported planned/billed purchase changes and allocated-transfer changes; define permitted corrections, settings edits, account closure and currency actions | Every mutation and safe rollout |
| Retry and rollout | Recoverable account creation; define idempotency retention/lookup, supported retries, release audience and gate ownership | Shared operation handling and deployment |

If full statements are rejected in favor of forecast-only tracking, revise the requirements and this plan before implementation: that choice removes core promised statement/payment behavior.

Publish OpenAPI, representative fixtures, capability definitions, and error/retry semantics for:

1. Card reference classification, setup, settings, lifecycle, and recovery-safe creation.
2. Card summaries: debt, positive card credit, nullable credit-limit values, next unpaid closed bill, other unpaid/overdue bills, open estimate, unallocated payments, calculation time.
3. Regular expense credit impact, installment preview, atomic purchase/plan/schedule creation, committed warnings, and permitted expense edits.
4. Plan list/detail, schedule pagination, aggregate progress and commitment grouping.
5. Statement list/detail/items/payment history, deterministic pagination/filtering, closure and conflicts.
6. Payment preview/eligibility, atomic transfer plus allocation, existing incoming-transfer discovery and allocation-only mutations.
7. Dashboard obligations independent of activity date filtering.

Define absent, null, zero, unsupported, and unavailable semantics explicitly. Also freeze sort order/tie breakers, capability reasons, versions, timezone/date types, idempotent replay results and legacy receipt compatibility. Return original operation results on replay; fetch fresh summaries for current balances afterward.

**Gate exit:** approved policy record, published schemas, shared fixtures and error cases, backend/frontend agreement on supported operations. DTO names and endpoint paths are finalized here rather than invented in UI code.

## 4. Proposed frontend structure

Keep primary navigation unchanged. `/accounts/:id` resolves the account and renders the card overview only when the backend identifies it as a configured card.

Proposed modules under `apps/web`:

- `components/finance/credit-cards/`: card navigation, overview, settings fields, statement list/detail, installment list/detail, purchase preview/confirmation, guided payment and existing-payment allocation.
- `lib/api/credit-cards.ts`: typed calls to approved endpoints, using the existing browser request boundary. Keep authoritative DTOs aligned with the contract snapshot.
- `lib/financial-operations.ts`: reusable pending-operation persistence and retry handling, extracted from the existing patterns when the first card mutation needs it.
- `lib/billing-dates.ts`: display calendar dates without converting them through UTC/browser timezone; show the configured billing timezone when relevant.
- Protected page wrappers for `/accounts/[id]/statements`, `/accounts/[id]/statements/[statementId]`, `/accounts/[id]/installments`, and `/accounts/[id]/installments/[planId]`.
- Proposed guided route: `/accounts/[id]/statements/[statementId]/payments/new`; allocation can be a separate dialog on statement details. Destination and statement come from validated server context, not editable query defaults.

Preserve statement filters and page position in URL search parameters, with a validated internal return destination through item/purchase/plan links. Existing `safeReturn` already accepts account subpaths; test the new nested flows and malicious destinations.

Reuse `useResource` for ordinary reads. Introduce a small financial refresh coordinator with subscriptions/revisions for affected resources; reload mounted subscribers and ensure future mounts fetch current values. Keep a documented mutation-to-resource map. This is application state coordination, not a second source of financial truth.

## 5. Delivery work packages

The sequence follows requirements section 9. Backend work happens in SpendSenseApi under a separate implementation request; descriptions here identify dependencies rather than mandate a database schema.

| Package | Frontend work | Backend dependency | Exit evidence |
| --- | --- | --- | --- |
| P0 — Decisions and contracts | Review screen/data matrix, recovery requirements and release gate | Policies and published API/fixtures from section 3 | Contract gate passes |
| P1 — Experience previews | Design overview and statement detail first; then settings, purchase, plans and payments; Storybook fixtures for compact, empty, unavailable and conflict states | Agreed concepts; reviewed fixture shapes before integration | Reviewable end-to-end screen flow with visibly mocked data |
| P2 — Foundation and overview (CC-01/06) | Typed API/proxy changes, card setup/settings, recovery-safe setup, card navigation, authoritative overview | Card classification/settings/summaries, capabilities, safe setup retry | Card setup and summary work in gated test environment; asset workflows preserved |
| P3 — Purchases and plans (CC-04/05/07) | Preview and warning state machine, durable purchase recovery, full-amount history badges, plan list/schedule | Atomic expense/plan/schedule, both preview paths, committed warnings, mutation restrictions | One expense per purchase; exact schedule; regular/installment credit warnings and replay verified |
| P4 — Statements (CC-02/03) | URL-backed lists, item/payment pagination, purchase/plan links, estimated versus closed state, authorized close review | Statement membership/closure, totals, status and overdue rules | Closed contents reconcile; old overdue bills remain visible; browser timezone cannot change billing |
| P5 — Payments and allocation (CC-03/08) | Guided review, separate existing-payment allocation, operation recovery, coordinated refresh | Atomic payment/allocation or documented recovery-safe equivalent; concurrency-safe allocation | Both balances change once; allocation alone never changes ledger or availability |
| P6 — Dashboard and release (CC-09) | Card account tiles, independent obligation queries, lifecycle/error polish, docs and authenticated acceptance | Aggregate obligations and completed lifecycle rules | Deployed financial reconciliation and complete release gate pass |

P1 layout exploration can start while P0 decisions are reviewed. Production network integration starts only after the applicable contracts are approved and deployed. P2–P5 remain unavailable to ordinary live users until P6 validation is complete. Estimates should follow P0; calendar, corrections and payment policy choices materially change scope.

## 6. Critical interaction designs

### Purchase and credit warning

Use an explicit flow: editing → preview pending → reviewable result → over-limit confirmation when needed → submitting → success, confirmed rejection, conflict, or unknown outcome.

- Key preview identity to all financial inputs and relevant settings version. Account, currency, amount, transaction date/type, financing inputs or limit/settings changes invalidate prior results and acknowledgement. Ignore stale responses; block saving while a required preview is unavailable and offer retry without clearing the draft.
- Regular purchases use authoritative credit impact. Installment preview should include that same impact with the server schedule. Do not generate authoritative installment amounts locally.
- A null limit produces no warning; reaching the limit exactly produces no warning. For an already-over-limit card, show total projected excess.
- Go back closes confirmation and retains the draft without submitting. Record anyway submits the reviewed valid draft through the normal operation, without an invented override field.
- Persist the exact payload/key before issuing the mutation. A submission lock prevents duplicate clicks. On unknown outcome, keep the operation locked to its original intent across navigation/reload and reconcile using approved replay/lookup semantics.
- Distinguish credit-impact changes caused by concurrent purchases from settings-version conflicts. Successful saves show their committed impact/warnings and trigger fresh reads; a successful purchase is never submitted again for acknowledgement. Conflicts require a fresh preview and review.

### Payments and allocation

- Guided payment resolves the closed statement and eligible owned source accounts, fixes destination/context, validates different accounts, then previews exact balance effects and intended allocation.
- Reuse transfer fields and review presentation, but submit the approved payment operation. Do not implement a naive transfer call followed by an allocation call.
- Existing-payment allocation selects server-discovered eligible money and its unallocated amount. Clearly state that it assigns an existing payment and moves no additional money.
- Use distinct recovery namespaces per user and operation, including account/statement context. Retain payload/key before submission; do not regenerate them on timeout, proxy failure, unreadable success response, or reload.
- Define which backend errors guarantee rejection/rollback. Never clear pending recovery merely because an HTTP error exists. A stale preview/allocation conflict reloads eligibility and remainder before another review.
- Tab-scoped storage matches the existing transfer pattern but is lost when the tab closes. Document this limitation and the contract's lookup/reconciliation path; if recovery must survive tab closure, settle that storage/lookup design in P0.
- Handle storage failures before sending a recovery-dependent mutation; show an actionable error and preserve the unsaved form. Recovery records contain financial intent, never auth tokens, and remain scoped to the authenticated local user.

### Refresh and financial presentation

| Successful mutation | Refresh |
| --- | --- |
| Purchase/permitted expense edit | Accounts, history/detail, spending/dashboard, card summary/credit preview, relevant plan/schedule and statements |
| Payment transfer plus allocation | Both account balances, transfer/history, card summary/credit preview, statement/payment history, allocation eligibility, dashboard obligations |
| Existing-payment allocation only | Statement totals/history, unallocated-payment summary/eligibility, next-payment/dashboard obligations; ledger remains unchanged |
| Statement close | Statement lists/detail/items, summary/next obligation, plan billed progress and commitments |
| Limit/settings change | Account/settings, summary, active previews; schedule-related data only under an approved settings-change policy |

A saved operation followed by failed refresh remains saved. Show unavailable/stale reads with retry instead of suggesting another write. Preserve the operation success result separately from resource refresh status.

Outstanding debt, cash, closed obligations, open estimates and future commitments have distinct labels and time scopes. Commitment grouping must specify billing month versus due month: requirements allow billing-month grouping while the backend proposal uses due month. Freeze that choice or explicit support for both in P0; never silently relabel one as the other.

## 7. Validation and release criteria

Add meaningful tests with each implemented package, using the existing Vitest/Testing Library and Playwright setup. Planning itself does not require running application tests.

| Layer | Required evidence |
| --- | --- |
| Backend/domain | Exact schedules and remainder policy; billing timezone/boundaries; full-purchase expense recognition; atomicity, ownership/nested-resource checks, mutation restrictions, concurrent allocation/closure/purchase races and idempotent replay |
| API boundary/contract | Approved paths pass allowlist; unapproved paths stay rejected; auth/origin checks and key/request-ID forwarding remain intact; old DTOs are not sent new fields; schemas and fixtures agree |
| Frontend behavior | Draft preservation, stale-preview suppression, warning invalidation, exact/null-limit cases, setup/purchase/payment recovery across remount, successful-save warning changes, allocation versus transfer distinction, URL list restoration |
| Component/accessibility | Compact/table alternatives, unavailable distinct from zero/empty, text status labels, keyboard dialogs/focus, errors and result announcements, plan fully billed versus paid terminology |
| Authenticated integration | Complete setup → regular/installment purchases → closure → partial/final payment → existing-payment allocation journey; balances/statements/spending reconciled through real API reads |
| Regression | Existing multicurrency asset accounts, categories, transaction/transfer workflows, dashboard activity filters and profile/auth gating |

Use deterministic financial fixtures: 12,000 / 12, a 20,000 limit, no limit, exact limit, already exceeded limit, positive card credit, older overdue bill plus new estimate, partial payment, unallocated prepayment, rounding remainder, short month and mismatched browser/card timezones. Add lost-response and concurrent-write cases instead of relying only on happy-path screenshots.

The canonical example must establish one 12,000 expense and 8,000 availability, then one 1,000 payment and 9,000 availability. Billing and allocation alone do not release credit or add spending. Test the richer mixed-charge statement example independently of total-debt calculations.

Before release, run repository lint, typecheck, unit/component tests, production build and Storybook build; then authenticated desktop/compact browser journeys, keyboard/screen-reader review, and deployed financial reconciliation. Do not count mocked browser coverage as deployed acceptance.

Release requires all requirements section 11 checks, known correction/onboarding limitations communicated before use, an accountable statement-closing process, recovery support and the agreed audience gate. Disabling entry points after rollout must preserve access to existing card obligations and safe payment/recovery paths; specify that operational behavior before launch.

## 8. First implementation slice after review

Start with P0's decision record and contract/fixture inventory, then P1's overview and statement-detail stories. Those two surfaces establish the distinctions between debt, bills, estimates, future commitments and unallocated money before modifying forms. Next implement the gated P2 foundation, including safe setup retries and resource refresh support, with P3–P6 tracked as explicit dependencies of live enablement.

## 9. Frontend implementation update — 2026-11-15

The user approved the recommended initial scope and requested frontend-only implementation while backend work proceeds separately. Gated frontend screens/forms, candidate API adapter, operation recovery, coordinated financial refresh, Storybook previews and tests are now implemented across CC-01–CC-09. Backend changes and migrations are not included. This does not mark P0 contract publication, backend work, connected browser acceptance or P6 release validation complete.

Use the [frontend integration contract](../contracts/credit-card-frontend.md) to reconcile the independently delivered backend and the [validation record](../validation/credit-card-frontend.md) to distinguish local checks from pending release evidence. Keep `CREDIT_CARD_EXPERIENCE_ENABLED=false` until the complete connected journey is validated.
