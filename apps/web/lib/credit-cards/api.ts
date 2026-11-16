import { data, request } from "../api/browser";
import type { AccountResponse } from "../api/models";
import type { CardSettings, CardSummary, EligiblePayment, InstallmentPlan, Page, PaymentAllocation, PaymentPreview, PurchasePreview, SchedulePortion, Statement, StatementItem } from "./models";

// Candidate wire adapter, isolated for reconciliation with the backend when it
// is delivered. Access is gated at the protected layout and server proxy.
export const cardApi = {
  summary: async (account: string | number) => summaryRead(await data<CardSummary>(`accounts/${account}/credit-card-summary`), account),
  settings: (account: string | number) => data<CardSettings>(`accounts/${account}/credit-card-settings`),
  statements: (account: string | number, query: string) => request<Page<Statement>>(`accounts/${account}/statements?${query}`),
  statement: async (account: string | number, statement: string | number) => owned(await data<Statement>(`statements/${statement}`), account),
  items: (statement: string | number, query: string) => request<Page<StatementItem>>(`statements/${statement}/items?${query}`),
  payments: (statement: string | number, query: string) => request<Page<PaymentAllocation>>(`statements/${statement}/payments?${query}`),
  plans: (account: string | number, query: string) => request<Page<InstallmentPlan>>(`accounts/${account}/installment-plans?${query}`),
  plan: async (account: string | number, plan: string | number) => owned(await data<InstallmentPlan>(`installment-plans/${plan}`), account),
  schedule: (plan: string | number, query: string) => request<Page<SchedulePortion>>(`installment-plans/${plan}/installments?${query}`),
  eligiblePayments: (account: string | number, query: string) => request<Page<EligiblePayment>>(`accounts/${account}/unallocated-card-payments?${query}`),
  purchasePreview: (account: number, payload: unknown, financed: boolean) => data<PurchasePreview>(`accounts/${account}/${financed ? "installment-preview" : "credit-impact-preview"}`, { method: "POST", json: payload }),
  paymentPreview: (statement: number, payload: unknown) => data<PaymentPreview>(`statements/${statement}/payment-preview`, { method: "POST", json: payload }),
};
function owned<T extends { account_id: number }>(value: T, account: string | number): T {
  if (!value || String(value.account_id) !== String(account)) throw new Error("This resource is unavailable for this account.");
  return value;
}
function summaryRead(value: CardSummary, account: string | number) {
  owned(value, account);
  const amounts = [value.ledger_balance, value.outstanding_debt, value.card_credit_balance, value.unallocated_payment_amount];
  const optionalAmounts = [value.credit_limit, value.available_credit, value.over_limit_amount];
  const decimal = (amount: unknown) => typeof amount === "string" && /^-?\d+(\.\d+)?$/.test(amount);
  if (!amounts.every(decimal) || !optionalAmounts.every((amount) => amount === null || decimal(amount)) ||
    !Number.isInteger(value.decimal_places) || value.decimal_places < 0 || !value.currency_code ||
    !Array.isArray(value.other_unpaid_statements) || !value.capabilities?.add_purchase || !value.capabilities.edit_settings ||
    value.next_statement === undefined || value.open_statement === undefined)
    throw new Error("The card summary is incomplete. Refresh after the API contract is available.");
  return value;
}
export function isCard(account: AccountResponse) {
  return account.category === "credit";
}
