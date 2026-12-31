export function validAmount(value: string, decimals: number, positive = true) {
  if (!/^-?\d+(\.\d+)?$/.test(value)) return false;
  if ((value.split(".")[1]?.length || 0) > decimals) return false;
  return !positive || (!value.startsWith("-") && /[1-9]/.test(value));
}
// Intl accepts decimal strings without first rounding them through binary floating point.
export function money(
  value: string,
  code: string,
  decimals = 2,
  locale = process.env.NEXT_PUBLIC_DEFAULT_LOCALE || "es-MX",
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    currencyDisplay: "code",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value as unknown as number);
}
export function localDateTime(iso?: string) {
  const date = iso ? new Date(iso) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
/** A period whose last day is before its first. Both are YYYY-MM-DD, which compare as text. */
export const endsBeforeStart = (from: string, to: string) => !!from && !!to && to < from;
export const backwardsPeriod = "Choose a day on or after the From date.";
export function dateQuery(from: string, to: string) {
  const query = new URLSearchParams();
  if (from) query.set("from", new Date(`${from}T00:00:00`).toISOString());
  if (to) {
    const end = new Date(`${to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    query.set("to", end.toISOString());
  }
  return query;
}
export function transferPath(transaction: {
  id: number;
  transfer_id: number | null;
}) {
  return transaction.transfer_id
    ? `transfers/${transaction.transfer_id}`
    : `transactions/${transaction.id}`;
}
export class LogicalSubmission {
  private pending?: { payload: string; key: string; unknown: boolean };
  constructor(recovered?: { payload: unknown; key: string }) {
    if (recovered)
      this.pending = {
        payload: JSON.stringify(recovered.payload),
        key: recovered.key,
        unknown: true,
      };
  }
  begin(payload: unknown) {
    const serialized = JSON.stringify(payload);
    if (this.pending?.unknown && this.pending.payload !== serialized)
      throw new Error(
        "Resolve the previous unknown outcome by retrying its unchanged values before changing this operation.",
      );
    if (this.pending?.payload !== serialized)
      this.pending = {
        payload: serialized,
        key: crypto.randomUUID(),
        unknown: false,
      };
    return this.pending!.key;
  }
  uncertain() {
    if (this.pending) this.pending.unknown = true;
  }
  resolved() {
    this.pending = undefined;
  }
}

export function safeReturn(value: string | null) {
  return value && /^\/(transactions|accounts|dashboard|budgets)([/?]|$)/.test(value)
    ? value
    : "/transactions";
}
/** Compares two amounts as they are written. An amount that is not finished is not lower. */
export function isLower(amount: string, than: string) {
  const units = (value: string) => {
    const [, whole, decimals = ""] = /^(\d+)(?:\.(\d*))?$/.exec(value.trim()) ?? [];
    return whole === undefined ? undefined : BigInt(whole + decimals.padEnd(8, "0"));
  };
  const [a, b] = [units(amount), units(than)];
  return a !== undefined && b !== undefined && a > 0 && a < b;
}
