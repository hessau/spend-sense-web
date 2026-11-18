// Published Rust HTTP DTOs. Display-only currency metadata belongs in models.ts.
import type { CardSettings, CardWarning, StatementItem } from "./models";

export type WireCapability = { allowed: boolean; blocked_reason: string | null };
export type WireStatement = {
  id: number; account_id: number; currency_id: number; currency_code: string;
  period_start: string; period_end_exclusive: string; closing_date: string;
  due_date: string; billing_timezone: string; status: "draft" | "closed";
  payment_status: string | null; remaining_payment: string | null;
  statement_total: string; allocated_payments: string; is_overdue: boolean;
  version: number; calculated_at: string; closed_at: string | null;
  item_count: number; can_close: boolean;
  capabilities: { close: WireCapability; record_payment: WireCapability; allocate_payment: WireCapability };
};
export type WireCardSummary = {
  account_id: number; currency_id: number; currency_code: string;
  signed_balance: string; total_debt: string; card_credit: string;
  credit_limit: string | null; available_credit: string | null;
  over_limit_amount: string | null; is_over_limit: boolean | null;
  unpaid_statement_count: number; unpaid_statement_total: string;
  overdue_statement_count: number; overdue_statement_total: string;
  next_payment: WireStatement | null; open_statement: WireStatement | null;
  open_regular_total: string; open_installment_total: string;
  unbilled_installment_total: string; unallocated_payment_total: string;
  unallocated_payment_count: number; closing_pending: boolean; calculated_at: string;
  capabilities: { record_purchase: WireCapability; edit_credit_limit: WireCapability };
};
export type WireInstallment = {
  id: number | null; installment_number: number; principal_amount: string;
  scheduled_billing_date: string; closing_date: string; due_date: string;
  billed_statement_id: number | null;
};
export type WirePlan = {
  id: number; account_id: number; currency_id: number; currency_code: string;
  purchase_transaction_id: number; purchase_amount: string; description: string;
  status: "active" | "fully_billed"; installment_count: number;
  first_billing_date: string; installments?: WireInstallment[];
};
export type WireImpact = {
  credit_limit: string | null; current_balance: string; projected_balance: string;
  available_credit: string | null; projected_available_credit: string | null;
  projected_over_limit_amount: string | null;
};
export type WirePreview = {
  account_id: number; currency_id: number; currency_code: string;
  credit_impact: WireImpact; warnings: CardWarning[];
  settings_version?: number; installments?: WireInstallment[];
};
export type WireItem = Omit<StatementItem, "kind"> & { statement_id: number; installment_id: number | null };
export type WireAllocation = { id: number; statement_id: number; transfer_id: number; amount: string; created_at: string };
export type RegularPreviewInput = { currency_id: number; amount: string; transaction_id?: number };
export type FinancedPreviewInput = {
  currency_id: number; amount: string; transaction_date: string;
  installment_count: number; first_billing_date?: string; expected_settings_version: number;
};
export type { CardSettings };
