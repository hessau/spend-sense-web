import type { Currency } from "../api/models";
import type { Capability, CardMoney, CardSummary, Statement, InstallmentPlan, SchedulePortion, PurchasePreview } from "./models";
import type { WireCapability, WireCardSummary, WireStatement, WireInstallment, WirePlan, WirePreview } from "./wire";

function invalid(): never { throw new Error("The card response is incomplete or belongs to another currency. Refresh the card information."); }
export function owned<T extends { account_id: number }>(value: T, account: string | number): T {
  if (!value || String(value.account_id) !== String(account)) throw new Error("This resource is unavailable for this account.");
  return value;
}
export function moneyContext(value: { currency_id: number; currency_code: string }, currencies: Currency[]): CardMoney {
  const currency = currencies.find((c) => c.id === value.currency_id && c.code === value.currency_code);
  if (!currency || !Number.isInteger(currency.decimal_places) || currency.decimal_places < 0 || currency.decimal_places > 4) invalid();
  return { currency_code: currency.code, decimal_places: currency.decimal_places };
}
export function amount(value: unknown, nullable = false): void {
  if (nullable && value === null) return;
  if (typeof value !== "string" || !/^-?\d+(\.\d+)?$/.test(value)) invalid();
}
export function capability(value: WireCapability): Capability {
  if (!value || typeof value.allowed !== "boolean" || !(value.blocked_reason === null || typeof value.blocked_reason === "string")) invalid();
  return { allowed: value.allowed, ...(value.blocked_reason ? { reason: value.blocked_reason } : {}) };
}
export function statement(value: WireStatement, currencies: Currency[]): Statement {
  const money = moneyContext(value, currencies);
  for (const n of [value.statement_total, value.allocated_payments]) amount(n);
  amount(value.remaining_payment, value.status === "draft");
  if (!["draft", "closed"].includes(value.status) || !Number.isInteger(value.version) || value.version <= 0 ||
    (value.status === "draft" && (value.remaining_payment !== null || value.payment_status !== null)) ||
    (value.status === "closed" && !["unpaid", "partially_paid", "paid"].includes(value.payment_status || ""))) invalid();
  return { ...value, ...money, capabilities: {
    close: capability(value.capabilities?.close),
    record_payment: capability(value.capabilities?.record_payment),
    allocate_payment: capability(value.capabilities?.allocate_payment),
  } };
}
export function summary(value: WireCardSummary, account: string | number, currencies: Currency[]): CardSummary {
  owned(value, account);
  const money = moneyContext(value, currencies);
  for (const n of [value.signed_balance, value.total_debt, value.card_credit, value.unallocated_payment_total,
    value.unpaid_statement_total, value.overdue_statement_total]) amount(n);
  for (const n of [value.credit_limit, value.available_credit, value.over_limit_amount]) amount(n, true);
  for (const n of [value.unpaid_statement_count, value.overdue_statement_count, value.unallocated_payment_count])
    if (!Number.isSafeInteger(n) || n < 0) invalid();
  const nested = (s: WireStatement | null) => {
    if (s === null) return null;
    owned(s, account);
    if (s.currency_id !== value.currency_id || s.currency_code !== value.currency_code) invalid();
    return statement(s, currencies);
  };
  return { ...value, ...money,
    ledger_balance: value.signed_balance, outstanding_debt: value.total_debt,
    card_credit_balance: value.card_credit, unallocated_payment_amount: value.unallocated_payment_total,
    next_statement: nested(value.next_payment), open_statement: nested(value.open_statement),
    capabilities: { add_purchase: capability(value.capabilities?.record_purchase), edit_settings: capability(value.capabilities?.edit_credit_limit) },
  };
}
export function portion(value: WireInstallment): SchedulePortion {
  amount(value.principal_amount);
  if (!Number.isInteger(value.installment_number) || value.installment_number < 1 ||
    !(value.billed_statement_id === null || (Number.isSafeInteger(value.billed_statement_id) && value.billed_statement_id > 0))) invalid();
  return { installment_number: value.installment_number, principal_amount: value.principal_amount,
    scheduled_billing_date: value.scheduled_billing_date, statement_id: value.billed_statement_id,
    is_billed: value.billed_statement_id !== null };
}
function minor(value: string, places: number): bigint {
  const [whole, fraction = ""] = value.split(".");
  if (value.startsWith("-") || /[1-9]/.test(fraction.slice(places))) invalid();
  return BigInt(whole || "0") * 10n ** BigInt(places) + BigInt(fraction.slice(0, places).padEnd(places, "0") || "0");
}
function decimal(value: bigint, places: number): string {
  const digits = value.toString().padStart(places + 1, "0");
  return places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;
}
export function plan(value: WirePlan, account: string | number, currencies: Currency[]): InstallmentPlan {
  owned(value, account);
  const money = moneyContext(value, currencies);
  amount(value.purchase_amount);
  if (!["active", "fully_billed"].includes(value.status) || !Number.isInteger(value.installment_count) || value.installment_count < 2 || value.installment_count > 120) invalid();
  const base = { ...value, ...money, next_installment: null };
  if (value.installments === undefined) return base;
  if (!Array.isArray(value.installments) || value.installments.length !== value.installment_count) invalid();
  const schedule = value.installments.map(portion);
  if (schedule.some((p, i) => p.installment_number !== i + 1)) invalid();
  if (schedule.reduce((n, p) => n + minor(p.principal_amount, money.decimal_places), 0n) !== minor(value.purchase_amount, money.decimal_places)) invalid();
  const future = schedule.filter((p) => !p.is_billed);
  return { ...base, schedule, billed_count: schedule.length - future.length,
    remaining_scheduled_amount: decimal(future.reduce((n, p) => n + minor(p.principal_amount, money.decimal_places), 0n), money.decimal_places),
    next_installment: future[0] ?? null };
}
export function preview(value: WirePreview, account: number, currencies: Currency[], financed: boolean): PurchasePreview {
  owned(value, account);
  const money = moneyContext(value, currencies);
  const impact = value.credit_impact;
  for (const n of [impact.current_balance, impact.projected_balance]) amount(n);
  for (const n of [impact.credit_limit, impact.projected_available_credit, impact.projected_over_limit_amount]) amount(n, true);
  if (!Array.isArray(value.warnings) || (financed && (!Number.isInteger(value.settings_version) || value.settings_version! <= 0 || !Array.isArray(value.installments)))) invalid();
  return { credit_impact: { ...impact, ...money }, warnings: value.warnings,
    ...(financed ? { settings_version: value.settings_version } : {}), schedule: financed ? value.installments!.map(portion) : [] };
}
