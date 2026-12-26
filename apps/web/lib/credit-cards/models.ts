export type DueRule =
  | { type: "days_after_close"; days: number }
  | { type: "day_of_month"; day: number; month_offset: 0 | 1 };
// Frontend display models normalized from the published Rust wire contract.
import type { Pagination, TransactionResponse, TransferResponse } from "../api/models";

export type CardMoney = { currency_code: string; decimal_places: number };
export type Capability = { allowed: boolean; reason?: string };
export type CardSettings = {
  credit_limit: string | null;
  closing_day: number;
  due_days_after_close: number | null;
  due_rule: DueRule;
  billing_timezone: string;
  version: number;
};
export type SchedulePreview = {
  closing_day: number;
  due_rule: DueRule;
  cycles: { closing_date: string; due_date: string }[];
};
export type Statement = CardMoney & {
  id: number;
  account_id: number;
  currency_id: number;
  period_start: string;
  period_end_exclusive: string;
  closing_date: string;
  due_date: string;
  billing_timezone: string;
  status: "draft" | "closed";
  payment_status: string | null;
  is_overdue: boolean;
  statement_total: string;
  allocated_payments: string;
  remaining_payment: string | null;
  version: number;
  capabilities: { close: Capability; record_payment: Capability; allocate_payment: Capability };
};
export type CardSummary = CardMoney & {
  account_id: number;
  currency_id: number;
  calculated_at: string;
  ledger_balance: string;
  outstanding_debt: string;
  card_credit_balance: string;
  credit_limit: string | null;
  available_credit: string | null;
  over_limit_amount: string | null;
  is_over_limit: boolean | null;
  next_statement: Statement | null;
  unpaid_statement_count: number;
  unpaid_statement_total: string;
  overdue_statement_count: number;
  overdue_statement_total: string;
  open_statement: Statement | null;
  unallocated_payment_amount: string;
  unallocated_payment_count: number;
  capabilities: { add_purchase: Capability; edit_settings: Capability };
};
export type StatementItem = {
  id: number | null;
  kind: "purchase" | "installment";
  description: string;
  purchase_transaction_id: number;
  purchase_amount: string;
  billed_amount: string;
  installment_plan_id: number | null;
  installment_number: number | null;
  installment_count: number | null;
};
export type PaymentAllocation = { id: number; transfer_id: number; transaction_id: number | null; amount: string; transfer_date: string | null; created_at: string };
export type EligiblePayment = { transfer_id: number; transfer_date: string; unallocated_amount: string };
export type SchedulePortion = {
  installment_number: number;
  principal_amount: string;
  scheduled_billing_date: string;
  statement_id: number | null;
  is_billed: boolean;
};
export type InstallmentPlan = CardMoney & {
  id: number;
  account_id: number;
  currency_id: number;
  purchase_transaction_id: number;
  description: string;
  purchase_date?: string;
  purchase_amount: string;
  installment_count: number;
  billed_count?: number;
  remaining_scheduled_amount?: string;
  next_installment: SchedulePortion | null;
  status: "active" | "fully_billed";
  billing_timezone?: string;
  schedule?: SchedulePortion[];
};
export type Page<T> = { data: T[]; pagination: Pagination; statement_id?: number; statement_version?: number };
export type CreditImpact = CardMoney & {
  credit_limit: string | null;
  current_balance: string;
  projected_balance: string;
  projected_available_credit: string | null;
  projected_over_limit_amount: string | null;
};
export type CardWarning = { code: string; blocking: boolean };
export type PurchasePreview = {
  credit_impact: CreditImpact;
  warnings: CardWarning[];
  settings_version?: number;
  schedule: SchedulePortion[];
};
export type CardTransaction = TransactionResponse & {
  installment_plan_id?: number | null;
  installment_plan?: { id: number; installment_count: number; first_billing_date: string } | null;
  credit_impact?: CreditImpact | null;
  warnings?: CardWarning[];
  capabilities?: { edit: Capability; delete: Capability };
};
export type CardTransfer = TransferResponse & { capabilities?: { edit: Capability; delete: Capability } };
export type PaymentPreview = CardMoney & {
  source_account_id: number;
  destination_account_id: number;
  source_balance_after: string;
  destination_balance_after: string;
  allocation_amount: string;
  remaining_payment_after: string;
  statement_version: number;
};
