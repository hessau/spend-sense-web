# Frontend validation and integration status

The frontend implementation covers the MVP product routes and manual finance workflows. This document distinguishes implementation checks from live acceptance; it does not mark the PRD's deployed integration criteria complete.

## Automated checks

Verified locally: all 45 workspace tests pass (27 web, 18 shared components), workspace TypeScript checks pass, the web ESLint check passes, and the Next.js production build succeeds. Playwright discovers 10 desktop/mobile scenarios; authenticated scenarios have not been executed without configured Auth0 test sessions. Anonymous browser navigation to the dashboard was verified to reach login, and protected API requests returned 401.

Unit and component tests cover decimal precision and exact display, date boundaries, transfer routing, logical submission keys, pending-profile gating, missing-field-only profile submission, username/provider errors, account creation without client ownership, dynamic categories/direction, history filters/pagination, final primary currency protection, transfer review and unknown-outcome retry. Server boundary tests cover anonymous access, cross-origin mutation rejection, endpoint allowlisting, access-token/idempotency forwarding and expired-token errors.

## Backend contract gap

PRD BE-10/FE-12 allows exchanging currencies within one account when the currency pairs differ. The current API `TransferDraft::normalize` in `SpendSenseApi/crates/spendsense-app/src/transfer.rs` rejects `source_account_id == destination_account_id` regardless of currency. The UI permits the required selection and displays the server's rejection. The backend must allow different currencies within the same account before this acceptance criterion can pass. No backend files were changed for this frontend task.

The Scalar document also omits reference-data and category route schemas. The implemented fields and lifecycle paths were verified directly against the backend handlers.

## Authenticated acceptance remaining

Auth0 setup instructions were requested as the handoff. No live credentials or bypass sessions were added. After setting up the web application in README:

1. Register, log in, recover a password, and log out. Verify that expired/inactive identities cannot reach financial data.
2. Complete a profile using separate first/last names; confirm only missing fields are submitted, username conflicts preserve inputs, and reference endpoints are called only after completion.
3. Create an account with multiple currencies and negative/positive opening balances. Confirm one primary and reconcile opening ledger entries against balances.
4. Add/reactivate/deactivate currencies, including backend lifecycle failures. Check final active currency protection and primary changes. Deactivate/reactivate/close an account, keeping historical access.
5. Add, edit and delete income, expenses and increase/decrease adjustments; reconcile old/new account-currency balances and summaries.
6. Create, edit and delete same/cross-currency transfers from either movement. Verify both sides, income/expense exclusion, identical-pair rejection, duplicate-submit prevention and replay after a lost response. Test same-account currency exchange after the backend correction above.
7. Combine dashboard and history filters, page through results, and return from details/edits with history filters preserved.
8. Run the main flows at compact and desktop widths, with keyboard-only input and a screen reader. Verify focus, field errors, announcements, long descriptions and negative balances in both themes.
9. Run these flows in the deployed test environment before declaring the MVP release complete.

No deployment or live financial data changes were performed.
