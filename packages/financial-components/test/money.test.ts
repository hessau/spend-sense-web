import {
  formatMoney,
  getCurrencyFractionDigits,
  normalizeCurrency,
  validateLocaleAndCurrency
} from "../src/utils/money";

function expectedCurrency(
  amount: number,
  locale: string,
  currency: string
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol"
  }).format(amount);
}

describe("money formatting", () => {
  it.each([
    ["MXN", 123456, 1234.56],
    ["USD", -8620, -86.2],
    ["JPY", 123456, 123456],
    ["KWD", 123456, 123.456],
    ["MXN", 0, 0],
    ["MXN", 9007199254740991, 90071992547409.9]
  ])("formats %s minor units with the currency precision", (currency, amountMinor, majorAmount) => {
    expect(
      formatMoney({ amountMinor, currency }, "es-MX", "MXN")
    ).toBe(expectedCurrency(majorAmount, "es-MX", currency));
  });

  it("derives zero- and three-decimal currency precision", () => {
    expect(getCurrencyFractionDigits("es-MX", "JPY")).toBe(0);
    expect(getCurrencyFractionDigits("es-MX", "KWD")).toBe(3);
  });

  it("normalizes valid currency codes", () => {
    expect(normalizeCurrency(" mxn ")).toBe("MXN");
  });

  it("rejects malformed currencies and unsafe minor units", () => {
    expect(() => normalizeCurrency("pesos")).toThrow(/three-letter ISO 4217 code/);
    expect(() =>
      formatMoney({ amountMinor: 12.5 }, "es-MX", "MXN")
    ).toThrow(/safe integer minor units/);
  });

  it("validates provider configuration", () => {
    expect(validateLocaleAndCurrency("es-MX", "mxn")).toEqual({
      locale: "es-MX",
      currency: "MXN"
    });
    expect(() => validateLocaleAndCurrency("", "MXN")).toThrow(/locale/);
  });
});
