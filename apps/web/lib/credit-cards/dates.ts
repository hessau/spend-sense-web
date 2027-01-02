import type { DueRule } from "./models";
import { getWebConfig } from "../env";
// Billing dates are calendar dates, not ledger instants. UTC is used only as a
// stable formatting container so browser timezone cannot shift the calendar day.
export function billingDate(value: string, locale = getWebConfig().locale) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Invalid billing date.");
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw new Error("Invalid billing date.");
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC", year: "numeric", month: "short", day: "numeric",
  }).format(date);
}

// Calendar-day arithmetic must not depend on the browser's timezone or DST.
function calendarDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date : undefined;
}
export type BillingRuleDraft = { mode: DueRule["type"]; days: string; fixedDate: string; monthOffset: 0 | 1 };
export const emptyBillingRule: BillingRuleDraft = { mode: "days_after_close", days: "", fixedDate: "", monthOffset: 1 };
// The first and last day a month picker may offer. Closing and due dates come from the API.
export function billingMonthDate(closing: string, offset: number, day: number) {
  const date = calendarDay(closing);
  if (!date || !Number.isInteger(offset) || !Number.isInteger(day) || day < 1 || day > 31) return undefined;
  const month = new Date(date); month.setUTCDate(1); month.setUTCMonth(month.getUTCMonth() + offset);
  const end = new Date(month); end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(0);
  month.setUTCDate(Math.min(day, end.getUTCDate()));
  const value = month.toISOString().slice(0, 10);
  return /^\d{4}-/.test(value) ? value : undefined;
}
// Puts what the user filled in into the API's format. Only the API knows whether the rule is valid.
export function dueRuleFromDraft(closing: string, draft: BillingRuleDraft): DueRule | undefined {
  if (!calendarDay(closing)) return undefined;
  if (draft.mode === "days_after_close") {
    return /^\d{1,4}$/.test(draft.days) ? { type: "days_after_close", days: Number(draft.days) } : undefined;
  }
  const fixed = calendarDay(draft.fixedDate);
  const month = billingMonthDate(closing, draft.monthOffset, 1);
  if (!fixed || !month || month.slice(0, 7) !== draft.fixedDate.slice(0, 7)) return undefined;
  return { type: "day_of_month", day: fixed.getUTCDate(), month_offset: draft.monthOffset };
}
export function billingRuleLabel(rule: DueRule) {
  return rule.type === "days_after_close" ? `${rule.days} calendar days after closing` : `Day ${rule.day} of the ${rule.month_offset === 1 ? "following" : "closing"} month`;
}
