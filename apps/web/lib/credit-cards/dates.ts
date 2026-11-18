import type { DueRule } from "./models";
// Billing dates are calendar dates, not ledger instants. UTC is used only as a
// stable formatting container so browser timezone cannot shift the calendar day.
export function billingDate(value: string, locale = "es-MX") {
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
export function billingScheduleFromDates(closing: string, due: string) {
  const closingDate = calendarDay(closing);
  const dueDate = calendarDay(due);
  if (!closingDate || !dueDate) return undefined;
  const days = (dueDate.getTime() - closingDate.getTime()) / 86_400_000;
  if (days < 1 || days > 90) return undefined;
  return { closing_day: closingDate.getUTCDate(), due_days_after_close: days };
}
export function offsetBillingDate(value: string, days: number) {
  const date = calendarDay(value);
  if (!date) return undefined;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}


export type BillingRuleDraft = { mode: DueRule["type"]; days: string; fixedDate: string; monthOffset: 0 | 1 };
export const emptyBillingRule: BillingRuleDraft = { mode: "days_after_close", days: "", fixedDate: "", monthOffset: 1 };
export function validDueRule(value: unknown, closingDay: number): value is DueRule {
  if (!value || typeof value !== "object" || !Number.isInteger(closingDay) || closingDay < 1 || closingDay > 31) return false;
  const v = value as Record<string, unknown>;
  if (v.type === "days_after_close") return Number.isInteger(v.days) && Number(v.days) >= 1 && Number(v.days) <= 90 && Object.keys(v).every((k) => ["type", "days"].includes(k));
  return v.type === "day_of_month" && Number.isInteger(v.day) && Number(v.day) >= 1 && Number(v.day) <= 31 &&
    (v.month_offset === 1 || (v.month_offset === 0 && closingDay <= 27 && Number(v.day) > closingDay)) &&
    Object.keys(v).every((k) => ["type", "day", "month_offset"].includes(k));
}
// Always anchor to the first of the target month; clamped dates never become new anchors.
export function billingMonthDate(closing: string, offset: number, day: number) {
  const date = calendarDay(closing);
  if (!date || !Number.isInteger(offset) || !Number.isInteger(day) || day < 1 || day > 31) return undefined;
  const month = new Date(date); month.setUTCDate(1); month.setUTCMonth(month.getUTCMonth() + offset);
  const end = new Date(month); end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(0);
  month.setUTCDate(Math.min(day, end.getUTCDate()));
  const value = month.toISOString().slice(0, 10);
  return /^\d{4}-/.test(value) ? value : undefined;
}
export function dueRuleFromDraft(closing: string, draft: BillingRuleDraft): DueRule | undefined {
  const date = calendarDay(closing);
  if (!date) return undefined;
  let rule: DueRule;
  if (draft.mode === "days_after_close") {
    if (!/^\d+$/.test(draft.days)) return undefined;
    rule = { type: "days_after_close", days: Number(draft.days) };
  } else {
    const fixed = calendarDay(draft.fixedDate);
    const month = billingMonthDate(closing, draft.monthOffset, 1);
    if (!fixed || !month || month.slice(0, 7) !== draft.fixedDate.slice(0, 7)) return undefined;
    rule = { type: "day_of_month", day: fixed.getUTCDate(), month_offset: draft.monthOffset };
  }
  return validDueRule(rule, date.getUTCDate()) ? rule : undefined;
}
export function deriveDueDate(closing: string, rule: DueRule) {
  const date = calendarDay(closing);
  if (!date || !validDueRule(rule, date.getUTCDate())) return undefined;
  return rule.type === "days_after_close" ? offsetBillingDate(closing, rule.days) : billingMonthDate(closing, rule.month_offset, rule.day);
}
export function billingRuleLabel(rule: DueRule) {
  return rule.type === "days_after_close" ? `${rule.days} calendar days after closing` : `Day ${rule.day} of the ${rule.month_offset === 1 ? "following" : "closing"} month`;
}
export function billingCyclePreview(closing: string, rule: DueRule) {
  const anchor = calendarDay(closing);
  if (!anchor || !validDueRule(rule, anchor.getUTCDate())) return [];
  return Array.from({ length: 3 }, (_, offset) => {
    const close = billingMonthDate(closing, offset, anchor.getUTCDate())!;
    return { closing: close, due: deriveDueDate(close, rule)! };
  });
}
