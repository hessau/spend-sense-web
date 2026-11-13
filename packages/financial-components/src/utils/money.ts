import type { Money } from "../types";

export type FormatMoneyOptions = Pick<
  Intl.NumberFormatOptions,
  "currencyDisplay" | "signDisplay" | "useGrouping"
>;

export function normalizeCurrency(currency: string): string {
  const normalized = currency.trim().toUpperCase();

  if (!/^[A-Z]{3}$/.test(normalized)) {
    throw new RangeError(
      `SpendSense currency must be a three-letter ISO 4217 code. Received: "${currency}".`
    );
  }

  return normalized;
}

export function validateLocaleAndCurrency(
  locale: string,
  currency: string
): { locale: string; currency: string } {
  const normalizedLocale = locale.trim();
  const normalizedCurrency = normalizeCurrency(currency);

  if (!normalizedLocale) {
    throw new RangeError("SpendSense locale must be a non-empty BCP 47 locale string.");
  }

  try {
    new Intl.NumberFormat(normalizedLocale, {
      style: "currency",
      currency: normalizedCurrency
    }).format(0);
  } catch (error) {
    throw new RangeError(
      `SpendSense could not format currency ${normalizedCurrency} with locale ${normalizedLocale}.`,
      { cause: error }
    );
  }

  return { locale: normalizedLocale, currency: normalizedCurrency };
}

export function getCurrencyFractionDigits(locale: string, currency: string): number {
  const fractionDigits = new Intl.NumberFormat(locale, {
    style: "currency",
    currency
  }).resolvedOptions().maximumFractionDigits;

  return fractionDigits ?? 2;
}

export function formatMoney(
  money: Money,
  locale: string,
  defaultCurrency: string,
  options: FormatMoneyOptions = {}
): string {
  if (!Number.isSafeInteger(money.amountMinor)) {
    throw new RangeError(
      `SpendSense money values must use safe integer minor units. Received: ${money.amountMinor}.`
    );
  }

  const currency = normalizeCurrency(money.currency ?? defaultCurrency);
  const fractionDigits = getCurrencyFractionDigits(locale, currency);
  const divisor = 10 ** fractionDigits;
  const majorAmount = money.amountMinor === 0 ? 0 : money.amountMinor / divisor;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    ...options
  }).format(majorAmount);
}
