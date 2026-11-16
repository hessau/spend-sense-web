// Storybook/test data only. Product screens never import fixtures.
import type { CardSummary, Statement, StatementItem, InstallmentPlan, SchedulePortion, Page, PaymentAllocation } from "./models";

const allowed = { allowed: true };
const denied = { allowed: false, reason: "This action is unavailable in the current state." };
export const statementFixture: Statement = {
  id: 201,
  account_id: 10,
  currency_id: 1,
  currency_code: "MXN",
  decimal_places: 2,
  period_start: "2026-10-21",
  period_end_exclusive: "2026-11-21",
  closing_date: "2026-11-20",
  due_date: "2026-12-10",
  billing_timezone: "America/Mexico_City",
  status: "closed",
  payment_status: "partially_paid",
  is_overdue: false,
  statement_total: "3800.00",
  allocated_payments: "2000.00",
  remaining_payment: "1800.00",
  version: 2,
  capabilities: { close: denied, record_payment: allowed, allocate_payment: allowed },
};
export const summaryFixture: CardSummary = {
  account_id: 10,
  currency_id: 1,
  currency_code: "MXN",
  decimal_places: 2,
  calculated_at: "2026-11-25T18:00:00Z",
  ledger_balance: "-15000.00",
  outstanding_debt: "15000.00",
  card_credit_balance: "0.00",
  credit_limit: "20000.00",
  available_credit: "5000.00",
  over_limit_amount: "0.00",
  is_over_limit: false,
  next_statement: statementFixture,
  other_unpaid_statements: [{
    ...statementFixture,
    id: 200,
    period_start: "2026-09-21",
    period_end_exclusive: "2026-10-21",
    closing_date: "2026-10-20",
    due_date: "2026-11-09",
    statement_total: "500.00",
    allocated_payments: "0.00",
    remaining_payment: "500.00",
    payment_status: "unpaid",
    is_overdue: true
  }],
  open_statement: {
    ...statementFixture,
    id: 202,
    status: "draft",
    payment_status: null,
    period_start: "2026-11-21",
    period_end_exclusive: "2026-12-21",
    closing_date: "2026-12-20",
    due_date: "2027-01-09",
    statement_total: "1300.00",
    allocated_payments: "0.00",
    remaining_payment: "1300.00",
    capabilities: { close: denied, record_payment: denied, allocate_payment: denied }
  },
  unallocated_payment_amount: "250.00",
  unallocated_payment_count: 1,
  capabilities: { add_purchase: allowed, edit_settings: allowed },
};
// Earliest unpaid closed statement is the older bill, including when overdue.
const newer = summaryFixture.next_statement!;
summaryFixture.next_statement = summaryFixture.other_unpaid_statements[0]!;
summaryFixture.other_unpaid_statements = [newer];
export const statementItemsFixture: StatementItem[] = [
  {
    id: 1,
    kind: "installment",
    description: "Laptop",
    purchase_transaction_id: 101,
    purchase_amount: "12000.00",
    billed_amount: "1000.00",
    installment_plan_id: 51,
    installment_number: 1,
    installment_count: 12
  },
  {
    id: 2,
    kind: "purchase",
    description: "Groceries",
    purchase_transaction_id: 102,
    purchase_amount: "2000.00",
    billed_amount: "2000.00",
    installment_plan_id: null,
    installment_number: null,
    installment_count: null
  },
  {
    id: 3,
    kind: "purchase",
    description: "Restaurant",
    purchase_transaction_id: 103,
    purchase_amount: "500.00",
    billed_amount: "500.00",
    installment_plan_id: null,
    installment_number: null,
    installment_count: null
  },
  {
    id: 4,
    kind: "installment",
    description: "Earlier purchase",
    purchase_transaction_id: 70,
    purchase_amount: "1800.00",
    billed_amount: "300.00",
    installment_plan_id: 42,
    installment_number: 4,
    installment_count: 6
  },
];
export const scheduleFixture: SchedulePortion[] = Array.from({ length: 12 }, (_, i) => ({
  installment_number: i + 1,
  principal_amount: "1000.00",
  scheduled_billing_date: `${2026 + Math.floor((10 + i) / 12)}-${String((10 + i) % 12 + 1).padStart(2, "0")}-20`,
  statement_id: i === 0 ? 201 : null,
  is_billed: i === 0,
}));
export const planFixture: InstallmentPlan = {
  id: 51,
  account_id: 10,
  currency_id: 1,
  currency_code: "MXN",
  decimal_places: 2,
  purchase_transaction_id: 101,
  description: "Laptop",
  purchase_date: "2026-11-13T18:00:00Z",
  purchase_amount: "12000.00",
  installment_count: 12,
  billed_count: 1,
  remaining_scheduled_amount: "11000.00",
  next_installment: scheduleFixture[1]!,
  status: "active",
  billing_timezone: "America/Mexico_City",
};
export function fixturePage<T>(data: T[]): Page<T> {
  return { data, pagination: { limit: 20, offset: 0, has_more: false } };
}
export const allocationsFixture: PaymentAllocation[] = [{
  id: 1,
  transfer_id: 301,
  transaction_id: 401,
  amount: "2000.00",
  transfer_date: "2026-11-25T12:00:00-06:00"
}];
