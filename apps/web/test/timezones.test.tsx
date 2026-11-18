import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { BillingTimezoneField } from "../components/finance/billing-timezone-field";
import { matchBrowserTimezone } from "../lib/timezones";
import type { TimezoneOption } from "../lib/api/models";
const mocks = vi.hoisted(() => ({ data: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data }));
const choices: TimezoneOption[] = [
  { id: "America/Mexico_City", name: "Mexico City", country_code: "MX" },
  { id: "America/New_York", name: "New York", country_code: "US" },
  { id: "America/Indiana/Indianapolis", name: "Indiana — Indianapolis", country_code: "US" },
];
const NativeDateTimeFormat = Intl.DateTimeFormat;
function browserZone(zone: string) {
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function(locale, options) {
    return new NativeDateTimeFormat(locale, { ...options, timeZone: options?.timeZone ?? zone });
  });
}
function Harness() {
  const [value, change] = useState("");
  const [options, setOptions] = useState<TimezoneOption[]>();
  const [attempted, setAttempted] = useState(false);
  const [visible, show] = useState(true);
  return <SpendSenseProvider locale="en-US" currency="USD">
    {visible && <BillingTimezoneField value={value} onChange={change} onOptions={setOptions}
      defaultAttempted={attempted} onDefaultAttempted={setAttempted} />}
    <button onClick={() => show(!visible)}>Toggle field</button>
    <output aria-label="Selected zone">{value}</output>
    <button disabled={!options?.some((option) => option.id === value)}>Submit card</button>
  </SpendSenseProvider>;
}
beforeEach(() => { mocks.data.mockReset().mockResolvedValue(choices); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it.each(["America/Mexico_City", "America/New_York"])("defaults from supported browser zone %s", async (zone) => {
  browserZone(zone);
  render(<Harness />);
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Billing timezone/ })).toHaveValue(zone));
  expect(screen.getByRole("group", { name: "Mexico" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "United States" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Submit card" })).toBeEnabled();
});
it("matches browser-normalized aliases to an offered ID", () => {
  browserZone("America/Indianapolis");
  expect(matchBrowserTimezone(choices)).toBe("America/Indiana/Indianapolis");
});
it("requires explicit choice for an unsupported browser zone and preserves manual choice after remount", async () => {
  browserZone("Europe/London");
  render(<Harness />);
  const select = await screen.findByRole("combobox", { name: /Billing timezone/ });
  expect(select).toHaveValue("");
  expect(screen.getByRole("button", { name: "Submit card" })).toBeDisabled();
  await userEvent.selectOptions(select, "America/New_York");
  expect(screen.getByRole("button", { name: "Submit card" })).toBeEnabled();
  await userEvent.click(screen.getByRole("button", { name: "Toggle field" }));
  await userEvent.click(screen.getByRole("button", { name: "Toggle field" }));
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Billing timezone/ })).toHaveValue("America/New_York"));
});
it("does not overwrite a manual override with the browser default", async () => {
  browserZone("America/Mexico_City");
  render(<Harness />);
  await userEvent.selectOptions(await screen.findByRole("combobox", { name: /Billing timezone/ }), "America/New_York");
  await userEvent.click(screen.getByRole("button", { name: "Toggle field" }));
  await userEvent.click(screen.getByRole("button", { name: "Toggle field" }));
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Billing timezone/ })).toHaveValue("America/New_York"));
});
it("waits for late options before applying the default", async () => {
  browserZone("America/New_York");
  let resolve!: (value: TimezoneOption[]) => void;
  mocks.data.mockImplementation(() => new Promise<TimezoneOption[]>((done) => { resolve = done; }));
  render(<Harness />);
  expect(screen.queryByRole("combobox", { name: /Billing timezone/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Submit card" })).toBeDisabled();
  resolve(choices);
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Billing timezone/ })).toHaveValue("America/New_York"));
});
it("shows failed options, blocks submission, and retries", async () => {
  browserZone("America/Mexico_City");
  mocks.data.mockRejectedValueOnce(new Error("Timezone options unavailable"));
  render(<Harness />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Timezone options unavailable");
  expect(screen.getByRole("button", { name: "Submit card" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Billing timezone/ })).toHaveValue("America/Mexico_City"));
  await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
});
it("returns an empty default if Intl detection fails or omits the zone", () => {
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => { throw new Error("Unavailable"); });
  expect(matchBrowserTimezone(choices)).toBe("");
  vi.mocked(Intl.DateTimeFormat).mockImplementation(function () {
    return { resolvedOptions: () => ({}) } as Intl.DateTimeFormat;
  });
  expect(matchBrowserTimezone(choices)).toBe("");
});
