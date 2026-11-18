import { describe, expect, it } from "vitest";
import { billingScheduleFromDates, offsetBillingDate } from "../lib/credit-cards/dates";

describe("billing date selection", () => {
  it("converts a cross-month selection into the existing recurring contract", () => {
    expect(billingScheduleFromDates("2026-11-20", "2026-12-05")).toEqual({ closing_day: 20, due_days_after_close: 15 });
  });
  it("counts calendar days across leap years, year boundaries and DST changes", () => {
    expect(billingScheduleFromDates("2028-02-28", "2028-03-01")?.due_days_after_close).toBe(2);
    expect(billingScheduleFromDates("2026-12-31", "2027-01-01")).toEqual({ closing_day: 31, due_days_after_close: 1 });
    expect(billingScheduleFromDates("2026-03-07", "2026-03-09")?.due_days_after_close).toBe(2);
  });
  it("enforces 1–90 days and rejects missing, malformed and impossible dates", () => {
    for (const pair of [["", "2026-11-20"], ["2026-02-30", "2026-03-05"], ["2026-11-20", "2026-11-20"], ["2026-11-20", "2026-11-19"], ["2026-01-01", "2026-04-02"], ["2026-1-1", "2026-01-02"]]) {
      expect(billingScheduleFromDates(pair[0]!, pair[1]!)).toBeUndefined();
    }
    expect(billingScheduleFromDates("2026-01-01", "2026-04-01")?.due_days_after_close).toBe(90);
  });
  it("computes picker limits across month boundaries", () => {
    expect(offsetBillingDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(offsetBillingDate("2026-01-01", 90)).toBe("2026-04-01");
    expect(offsetBillingDate("", 1)).toBeUndefined();
  });
});


import { billingCyclePreview, billingRuleLabel, deriveDueDate, dueRuleFromDraft, validDueRule } from "../lib/credit-cards/dates";
it("keeps fixed day 31 through February clamping and recovers March", () => {
  const rule = { type: "day_of_month", day: 31, month_offset: 1 } as const;
  expect(billingCyclePreview("2027-01-20", rule).map((c) => c.due)).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
  expect(deriveDueDate("2028-01-20", rule)).toBe("2028-02-29");
  expect(deriveDueDate("2026-12-20", rule)).toBe("2027-01-31");
  expect(billingRuleLabel(rule)).toBe("Day 31 of the following month");
});
it("validates both due rule variants and selected reference month", () => {
  expect(validDueRule({type:"day_of_month", day:31, month_offset:0}, 28)).toBe(false);
  expect(validDueRule({type:"day_of_month", day:20, month_offset:0}, 5)).toBe(true);
  expect(validDueRule({type:"day_of_month", day:5, month_offset:1, days:20}, 20)).toBe(false);
  expect(dueRuleFromDraft("2026-11-20", {mode:"day_of_month", days:"15", fixedDate:"2026-12-05", monthOffset:1})).toEqual({type:"day_of_month",day:5,month_offset:1});
  expect(dueRuleFromDraft("2026-11-20", {mode:"day_of_month", days:"15", fixedDate:"2026-11-25", monthOffset:1})).toBeUndefined();
});
