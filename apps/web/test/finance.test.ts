import { describe, expect, it } from "vitest";
import {
  dateQuery,
  holdsCurrency,
  isZero,
  isLower,
  LogicalSubmission,
  money,
  transferPath,
  validAmount,
  safeReturn,
} from "../lib/finance";
describe("financial correctness", () => {
  it("formats large decimals without rounding through a JavaScript number", () => {
    expect(money("9007199254740993.25", "MXN")).toContain(
      "9,007,199,254,740,993.25",
    );
    expect(money("-24.30", "USD")).toContain("-");
  });
  it("compares amounts as they are written", () => {
    for (const [amount, than] of [["9", "10"], ["9007199254740993.24", "9007199254740993.25"], ["0.1", "0.1000001"], ["5.", "6"]] as const)
      expect(isLower(amount, than), amount).toBe(true);
    for (const [amount, than] of [["10", "10.00"], ["10", "9"], ["0", "9"], ["", "9"], ["-1", "9"], ["1e1", "99"], ["5", ""]] as const)
      expect(isLower(amount, than), amount).toBe(false);
  });
  it("validates precision, signs, and positive amounts", () => {
    for (const value of ["0.001", "-1", "0.00", "1e2", "NaN"])
      expect(validAmount(value, 2)).toBe(false);
    expect(validAmount("0.01", 2)).toBe(true);
    expect(validAmount("1.1", 0)).toBe(false);
    expect(validAmount("-140.00", 2, false)).toBe(true);
  });
  it("uses inclusive local start and exclusive next-day end", () => {
    const query = dateQuery("2026-11-01", "2026-11-02");
    expect(query.get("from")).toBe(new Date(2026, 10, 1).toISOString());
    expect(query.get("to")).toBe(new Date(2026, 10, 3).toISOString());
  });
  it("resolves either movement to the same transfer", () => {
    expect(transferPath({ id: 10, transfer_id: 3 })).toBe("transfers/3");
    expect(transferPath({ id: 11, transfer_id: 3 })).toBe("transfers/3");
  });
  it("reuses keys and blocks replacing an unresolved operation", () => {
    const operation = new LogicalSubmission();
    const payload = { amount: "10" };
    const key = operation.begin(payload);
    operation.uncertain();
    expect(operation.begin({ ...payload })).toBe(key);
    expect(() => operation.begin({ amount: "20" })).toThrow(/unknown outcome/);
    operation.resolved();
    expect(operation.begin(payload)).not.toBe(key);
  });
});

it("returns only to this app's own pages", () => {
  for (const path of ["/budgets", "/budgets?x=1", "/transactions/7", "/dashboard"]) expect(safeReturn(path)).toBe(path);
  for (const path of [null, "", "//evil.test", "https://evil.test/budgets", "/budgets.evil.test", "/auth/logout"])
    expect(safeReturn(path)).toBe("/transactions");
});

describe("endsBeforeStart", () => {
  it("is true only when both days are set and the last is before the first", async () => {
    const { endsBeforeStart } = await import("../lib/finance");
    expect(endsBeforeStart("2026-12-10", "2026-12-01")).toBe(true);
    expect(endsBeforeStart("2026-12-10", "2026-12-10")).toBe(false);
    expect(endsBeforeStart("2026-12-10", "")).toBe(false);
    expect(endsBeforeStart("", "2026-12-01")).toBe(false);
  });
});

describe("holdsCurrency", () => {
  const accounts = [
    { id: 1, currencies: [{ currency_id: 1 }, { currency_id: 2 }] },
    { id: 2, currencies: [{ currency_id: 1 }] },
  ];
  it("keeps the currency filter when the chosen account holds it", () => {
    expect(holdsCurrency(accounts, "1", "2")).toBe(true);
    expect(holdsCurrency(accounts, "2", "2")).toBe(false);
  });
  it("has nothing to drop without an account or without a currency", () => {
    expect(holdsCurrency(accounts, "", "2")).toBe(true);
    expect(holdsCurrency(accounts, "2", null)).toBe(true);
    expect(holdsCurrency(accounts, "2", "")).toBe(true);
  });
  it("drops it for an account that is not in the list", () => {
    expect(holdsCurrency(accounts, "9", "1")).toBe(false);
  });
});

describe("isZero", () => {
  it("reads a total of nothing however it is written", () => {
    for (const amount of ["0", "0.00", "-0", "-0.0000", "000", ".0"]) expect(isZero(amount), amount).toBe(true);
  });
  it("is not fooled by an amount, or by text that is not one", () => {
    for (const amount of ["0.01", "-0.10", "10", "", "-", ".", "abc", "0,00"]) expect(isZero(amount), amount).toBe(false);
  });
});
