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
