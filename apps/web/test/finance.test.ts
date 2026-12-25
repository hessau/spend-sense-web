import { describe, expect, it, vi } from "vitest";
import {
  dateQuery,
  daysAgo,
  LogicalSubmission,
  money,
  transferPath,
  validAmount,
} from "../lib/finance";
describe("financial correctness", () => {
  it("formats large decimals without rounding through a JavaScript number", () => {
    expect(money("9007199254740993.25", "MXN")).toContain(
      "9,007,199,254,740,993.25",
    );
    expect(money("-24.30", "USD")).toContain("-");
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
  it("counts days back across a month end", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 10, 12) });
    try {
      expect(daysAgo(0)).toBe("2026-12-10");
      expect(daysAgo(29)).toBe("2026-11-11");
    } finally {
      vi.useRealTimers();
    }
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
