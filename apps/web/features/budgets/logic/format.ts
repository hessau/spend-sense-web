import { useFinancialFormatting } from "@spendsense/financial-components";
import { useFinance } from "../../../components/finance/workspace";
import { money } from "../../../lib/finance";

export function useBudgetFormat() {
  const { currencies } = useFinance();
  const { locale } = useFinancialFormatting();
  return {
    amount: (value: string, { currency_id, currency_code }: { currency_id: number; currency_code: string }) =>
      money(value, currency_code, currencies.find((currency) => currency.id === currency_id)?.decimal_places),
    // UTC keeps the calendar day the same in every browser.
    month: (month: string) =>
      new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-01T12:00:00Z`)),
  };
}
