import { expect, it } from "vitest";
import { billingMonthDate, billingRuleLabel, dueRuleFromDraft } from "../lib/credit-cards/dates";

it("describes both kinds of due rule", () => {
  expect(billingRuleLabel({ type: "day_of_month", day: 31, month_offset: 1 })).toBe("Day 31 of the following month");
  expect(billingRuleLabel({ type: "day_of_month", day: 25, month_offset: 0 })).toBe("Day 25 of the closing month");
  expect(billingRuleLabel({ type: "days_after_close", days: 20 })).toBe("20 calendar days after closing");
});
it("limits the picker to the selected month across short months, leap years and year ends", () => {
  expect(billingMonthDate("2027-01-31", 1, 1)).toBe("2027-02-01");
  expect(billingMonthDate("2027-01-31", 1, 31)).toBe("2027-02-28");
  expect(billingMonthDate("2028-01-31", 1, 31)).toBe("2028-02-29");
  expect(billingMonthDate("2026-12-20", 1, 31)).toBe("2027-01-31");
  expect(billingMonthDate("", 1, 31)).toBeUndefined();
});
it("puts a complete draft in the API's format and leaves the rule to the API", () => {
  const draft = { mode: "day_of_month", days: "15", fixedDate: "2026-12-05", monthOffset: 1 } as const;
  expect(dueRuleFromDraft("2026-11-20", draft)).toEqual({ type: "day_of_month", day: 5, month_offset: 1 });
  expect(dueRuleFromDraft("2026-11-20", { ...draft, mode: "days_after_close" })).toEqual({ type: "days_after_close", days: 15 });
  expect(dueRuleFromDraft("2026-11-20", { ...draft, mode: "days_after_close", days: "91" })).toEqual({ type: "days_after_close", days: 91 });
});
it("asks nothing while the draft is incomplete or the date is outside the selected month", () => {
  const draft = { mode: "day_of_month", days: "", fixedDate: "2026-11-25", monthOffset: 1 } as const;
  expect(dueRuleFromDraft("2026-11-20", draft)).toBeUndefined();
  expect(dueRuleFromDraft("", { ...draft, fixedDate: "2026-12-05" })).toBeUndefined();
  expect(dueRuleFromDraft("2026-02-30", { ...draft, fixedDate: "2026-03-05" })).toBeUndefined();
  for (const days of ["", "-1", "1.5", "abc"]) {
    expect(dueRuleFromDraft("2026-11-20", { ...draft, mode: "days_after_close", days })).toBeUndefined();
  }
});
