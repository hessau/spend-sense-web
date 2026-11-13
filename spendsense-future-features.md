# SpendSense Future Features

**Status:** Deferred ideas and open questions  
**Product:** SpendSense  

The [MVP PRD](spendsense-product-requirements.md) defines the first release. These items were present in the earlier product document or explicitly deferred by the current PRD. They are not MVP acceptance criteria, and their rules need a separate decision before implementation.

## Specialized accounts

| Feature | Earlier proposed fields or behavior | Questions to resolve |
| --- | --- | --- |
| Savings details | Monthly withdrawal limit and expected annual rate | Whether limits are informational or enforced, and how interest is calculated |
| Investment accounts | Maturity date and expected annual rate | Valuation, performance, and market-price rules |
| Credit accounts | Annual interest rate, statement cut day, and payment due day | Balance signs, payments from asset accounts, fees, and reconciliation |
| Loan accounts | A loan detail model was not defined; payment schedules were deferred | Define principal and interest treatment, repayment allocation, and amortization rules before enabling the type |

### Credit statements

The earlier PRD proposed statement date, payment due date, currency, total balance, minimum payment, previous balance, payments received, new charges, interest, fees, and a status of `pending`, `paid_minimum`, `paid_full`, or `overdue`.

Decide whether values are entered or calculated, how payments link to statements, how partial payments affect status, whether a multicurrency account has separate statements per currency, and how late fees and interest become transactions. Credit statement screens and backend work remain deferred with credit accounts.

## Reporting and data movement

- Advanced transaction search, amount filters, duplicate action, and monthly reports.
- CSV import and export, including duplicate detection and validation rules.
- Consolidated reporting across currencies, including an exchange-rate source, effective date, direction, rounding policy, and clear labeling of original and converted values.
- Assets, debts, and net-worth totals after specialized account and currency-conversion rules are defined.
- Transaction splits across categories after their transaction semantics are defined. Refunds and reimbursements remain an open MVP decision in the PRD.

## Automation and collaboration

- Recurring transactions, budgets, spending alerts, and notifications.
- Receipt attachments.
- Bank and credit-card integrations with automatic transaction synchronization.
- Automatic foreign-exchange rates.
- Shared access between authenticated household users. Define ownership and permissions before changing the data model.

## Open future decisions

1. Which social identity providers, if any, should be offered?
2. Should institutions such as banks or brokerages be first-class account data?
3. How should credit-card payments connect an asset account to a credit account?
4. Which rules govern investment performance and loan repayment schedules?
5. When should historical exchange rates be entered manually or supplied by a provider?
6. How should collaboration change the current single-user ownership model?
