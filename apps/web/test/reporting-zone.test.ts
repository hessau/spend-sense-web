import { expect, test } from "vitest";
import { dateQuery, instantAt, showMoment, wallTime } from "../lib/reporting-zone";

const mexico = "America/Mexico_City";

test("a day starts at the saved zone's midnight, not the device's", () => {
  expect(instantAt(mexico, "2026-11-01")).toBe("2026-11-01T06:00:00.000Z");
  expect(instantAt("Asia/Tokyo", "2026-11-01")).toBe("2026-10-31T15:00:00.000Z");
  expect(instantAt("UTC", "2026-11-01T08:30")).toBe("2026-11-01T08:30:00.000Z");
});

test("a period ends when the day after its last day starts in the saved zone", () => {
  const query = dateQuery("2026-11-01", "2026-11-30", mexico);
  expect(query.get("from")).toBe("2026-11-01T06:00:00.000Z");
  expect(query.get("to")).toBe("2026-12-01T06:00:00.000Z");
  // 30 November 21:00 in Mexico City is inside it, though it is already December in UTC.
  expect("2026-12-01T03:00:00.000Z" < query.get("to")!).toBe(true);
});

test("the day a clock change happens keeps its own midnight", () => {
  // New York leaves summer time on 1 November 2026: midnight is still four hours behind, noon is five.
  expect(instantAt("America/New_York", "2026-11-01")).toBe("2026-11-01T04:00:00.000Z");
  expect(instantAt("America/New_York", "2026-11-01T12:00")).toBe("2026-11-01T17:00:00.000Z");
  expect(instantAt("America/New_York", "2026-03-08T12:00")).toBe("2026-03-08T16:00:00.000Z");
});

test("a moment is written and read back in the saved zone", () => {
  expect(wallTime(mexico, "2026-12-01T05:30:00Z")).toBe("2026-11-30T23:30");
  expect(instantAt(mexico, wallTime(mexico, "2026-12-01T05:30:00Z"))).toBe("2026-12-01T05:30:00.000Z");
  // One setting decides how a moment reads, so it matches the money beside it.
  const before = process.env.NEXT_PUBLIC_DEFAULT_LOCALE;
  try {
    process.env.NEXT_PUBLIC_DEFAULT_LOCALE = "en-US";
    expect(showMoment("2026-12-01T05:30:00Z", mexico)).toBe("11/30/2026, 11:30:00 PM");
    process.env.NEXT_PUBLIC_DEFAULT_LOCALE = "es-MX";
    expect(showMoment("2026-12-01T05:30:00Z", mexico)).toBe("30/11/2026, 11:30:00 p.m.");
  } finally {
    // Assigning undefined would leave the string "undefined", which is not a locale.
    if (before === undefined) delete process.env.NEXT_PUBLIC_DEFAULT_LOCALE;
    else process.env.NEXT_PUBLIC_DEFAULT_LOCALE = before;
  }
});

test("without a saved zone the device decides, as before", () => {
  expect(instantAt(null, "2026-11-01")).toBe(new Date("2026-11-01T00:00:00").toISOString());
  expect(instantAt(undefined, "2026-11-01T08:30")).toBe(new Date("2026-11-01T08:30").toISOString());
  expect(wallTime(null, instantAt(null, "2026-11-01T08:30"))).toBe("2026-11-01T08:30");
});
