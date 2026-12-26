import { data, request } from "../api/browser";
import type { AccountResponse, Currency, TransferResponse } from "../api/models";
import type { CardSettings, DueRule, EligiblePayment, Page, PaymentAllocation, PaymentPreview, SchedulePreview, StatementItem } from "./models";
import type { WireCardSummary, WireStatement, WireItem, WireAllocation, WirePlan, WirePreview, RegularPreviewInput, FinancedPreviewInput } from "./wire";
import { amount, moneyContext, owned, plan, preview, statement, summary } from "./normalize";

async function currencies(context?: { account_id: number; currency_id: number; currency_code: string }): Promise<Currency[]> {
  const refs = await data<Currency[]>("currencies");
  if (!context || refs.some((c) => c.id === context.currency_id && c.code === context.currency_code)) return refs;
  // Reference lists omit retired currencies. Owned account history retains its
  // actual currency metadata, so historical statements remain readable.
  const account = await data<AccountResponse>(`accounts/${context.account_id}`);
  if (account.id !== context.account_id || account.category !== "credit") throw new Error("This card is unavailable.");
  const historical = account.currencies.find((c) => c.currency_id === context.currency_id && c.code === context.currency_code);
  if (!historical) throw new Error("The card currency metadata is unavailable.");
  return [...refs, { id: historical.currency_id, code: historical.code, name: historical.name, decimal_places: historical.decimal_places }];
}
// Checks the shape only. Which days are allowed is the API's rule.
function isDueRule(value: unknown): value is DueRule {
  if (!value || typeof value !== "object") return false;
  const rule = value as Record<string, unknown>;
  return rule.type === "days_after_close" ? Number.isInteger(rule.days)
    : rule.type === "day_of_month" && Number.isInteger(rule.day) && (rule.month_offset === 0 || rule.month_offset === 1);
}
export const cardApi = {
  schedulePreview: async (closingDate: string, dueRule: DueRule): Promise<SchedulePreview> => {
    const value = await data<SchedulePreview>("billing-schedule-preview", { method: "POST", json: { closing_date: closingDate, due_rule: dueRule } });
    if (!Number.isInteger(value?.closing_day) || !isDueRule(value.due_rule) || !value.cycles?.length || value.cycles[0]!.closing_date !== closingDate) throw new Error("The payment dates are unavailable.");
    return value;
  },
  summary: async (account: string | number) => {
    const value = owned(await data<WireCardSummary>(`accounts/${account}/credit-card-summary`), account);
    return summary(value, account, await currencies(value));
  },
  settings: async (account: string | number): Promise<CardSettings> => {
    const value = await data<CardSettings>(`accounts/${account}/credit-card-settings`);
    const rule = value.due_rule === undefined ? { type: "days_after_close", days: value.due_days_after_close } : value.due_rule;
    if (!Number.isInteger(value.closing_day) || !isDueRule(rule) || (rule.type === "day_of_month" && value.due_days_after_close !== null) || (rule.type === "days_after_close" && value.due_days_after_close !== rule.days)) throw new Error("The card billing rule is invalid. Refresh the card information.");
    return { ...value, due_rule: rule };
  },
  statements: async (account: string | number, query: string) => {
    const page = await request<Page<WireStatement>>(`accounts/${account}/statements?${query}`);
    const refs = await currencies(page.data[0]);
    return { ...page, data: page.data.map((s) => statement(owned(s, account), refs)) };
  },
  statement: async (account: string | number, id: string | number) => {
    const value = owned(await data<WireStatement>(`statements/${id}`), account);
    return statement(value, await currencies(value));
  },
  items: async (id: string | number, query: string): Promise<Page<StatementItem>> => {
    const page = await request<Page<WireItem>>(`statements/${id}/items?${query}`);
    if (String(page.statement_id) !== String(id) || (!Number.isSafeInteger(page.statement_version) || Number(page.statement_version) <= 0)) throw new Error("Statement items are unavailable for this statement.");
    return { ...page, data: page.data.map((item) => {
      if (String(item.statement_id) !== String(id)) throw new Error("Statement item belongs to another statement.");
      amount(item.billed_amount); amount(item.purchase_amount);
      return { ...item, kind: item.installment_id === null ? "purchase" : "installment" };
    }) };
  },
  payments: async (id: string | number, query: string): Promise<Page<PaymentAllocation>> => {
    const page = await request<Page<WireAllocation>>(`statements/${id}/payments?${query}`);
    const resolved = await Promise.allSettled(page.data.map(async (p) => {
      const transfer = await data<TransferResponse>(`transfers/${p.transfer_id}`);
      if (transfer.id !== p.transfer_id) throw new Error("Payment transfer is unavailable.");
      return transfer;
    }));
    return { ...page, data: page.data.map((p, i) => {
      if (String(p.statement_id) !== String(id)) throw new Error("Payment belongs to another statement.");
      amount(p.amount);
      const result = resolved[i];
      const transfer = result?.status === "fulfilled" ? result.value : null;
      return { ...p, transaction_id: transfer?.destination_transaction_id ?? null, transfer_date: transfer?.transfer_date ?? null };
    }) };
  },
  plans: async (account: string | number, query: string) => {
    const page = await request<Page<WirePlan>>(`accounts/${account}/installment-plans?${query}`);
    const refs = await currencies(page.data[0]);
    return { ...page, data: page.data.map((p) => plan(p, account, refs)) };
  },
  plan: async (account: string | number, id: string | number) => {
    const value = owned(await data<WirePlan>(`installment-plans/${id}`), account);
    if (!Array.isArray(value.installments)) throw new Error("The installment schedule is incomplete.");
    const [refs, settings] = await Promise.all([currencies(value), cardApi.settings(account)]);
    return { ...plan(value, account, refs), billing_timezone: settings.billing_timezone };
  },
  eligiblePayments: (account: string | number, query: string) => request<Page<EligiblePayment>>(`accounts/${account}/unallocated-card-payments?${query}`),
  purchasePreview: async (account: number, payload: RegularPreviewInput | FinancedPreviewInput, financed: boolean) => {
    const value = await data<WirePreview>(`accounts/${account}/${financed ? "installment-preview" : "credit-impact-preview"}`, { method: "POST", json: payload });
    if (value.currency_id !== payload.currency_id) throw new Error("The purchase preview belongs to another currency.");
    return preview(value, account, await currencies(value), financed);
  },
  paymentPreview: async (id: number, payload: unknown): Promise<PaymentPreview> => {
    const value = await data<PaymentPreview & { currency_id: number }>(`statements/${id}/payment-preview`, { method: "POST", json: payload });
    for (const n of [value.source_balance_after, value.destination_balance_after, value.allocation_amount, value.remaining_payment_after]) amount(n);
    return { ...value, ...moneyContext(value, await currencies({ account_id: value.destination_account_id, currency_id: value.currency_id, currency_code: value.currency_code })) };
  },
};
export function isCard(account: AccountResponse) { return account.category === "credit"; }
