import { useFinancialFormatting } from "@spendsense/financial-components";
import { useFinance } from "../../../components/finance/workspace";
import { money } from "../../../lib/finance";
import type { Schedule } from "../api/models";

// UTC keeps the calendar day the same in every browser.
const noon = (day: string) => new Date(`${day}T12:00:00Z`);

export function lastDay(month: string) {
  const day = noon(`${month}-01`);
  day.setUTCMonth(day.getUTCMonth() + 1, 0);
  return day.toISOString().slice(0, 10);
}

/** The month and those after it. */
export const monthsFrom = (month: string, count: number) => Array.from({ length: count }, (_, i) => {
  const day = noon(`${month}-01`);
  day.setUTCMonth(day.getUTCMonth() + i);
  return day.toISOString().slice(0, 7);
});

export const rhythms = { month: "Every month", half_month: "Twice a month", year: "Every year" } as const;

export function useBudgetFormat() {
  const { currencies, timezone } = useFinance();
  const { locale } = useFinancialFormatting();
  /** From 1 to 12. */
  const monthName = (month: number) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long" }).format(noon(`2024-${String(month).padStart(2, "0")}-01`));
  // A shorter month uses its last day, so day 31 always is the last one.
  const monthDay = (day: number) => day === 31 ? "Last day" : String(day);
  return {
    monthName,
    monthDay,
    /** Such as "Twice a month: 15, Last day". */
    schedule: ({ every, day, second_day, month }: Schedule) =>
      `${rhythms[every]}: ${[...(month ? [monthName(month)] : []), monthDay(day), ...(second_day ? [monthDay(second_day)] : [])].join(", ")}`,
    amount: (value: string, { currency_id, currency_code }: { currency_id: number; currency_code: string }) =>
      money(value, currency_code, currencies.find((currency) => currency.id === currency_id)?.decimal_places),
    month: (month: string) =>
      new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" }).format(noon(`${month}-01`)),
    /** A moment in the person's own time, as on the transaction pages. */
    moment: (moment: string) => new Intl.DateTimeFormat(locale, { timeZone: timezone ?? undefined, day: "numeric", month: "short", year: "numeric" }).format(new Date(moment)),
    day: (day: string) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", month: "short" }).format(noon(day)),
  };
}
