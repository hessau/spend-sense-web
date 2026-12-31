import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { OnboardingAccountForm } from "../components/finance/onboarding-account";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ timezones: vi.fn(), schedule: vi.fn(), data: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("../lib/api/browser", () => ({ data: (path: string, ...args: unknown[]) => path === "timezones" ? mocks.timezones() : path === "billing-schedule-preview" ? mocks.schedule(...args) : mocks.data(path, ...args) }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, cardsEnabled: true, refresh: mocks.refresh,
  currencies: [{ id: 1, code: "MXN", name: "Peso", decimal_places: 2 }, { id: 2, code: "USD", name: "Dollar", decimal_places: 2 }],
  types: [{ id: 1, name: "Savings", category: "savings" }, { id: 3, name: "Credit Card", category: "credit" }],
}) }));
beforeEach(() => { mocks.timezones.mockResolvedValue([
  { id: "America/Mexico_City", name: "Mexico City", country_code: "MX" },
  { id: "America/New_York", name: "New York", country_code: "US" },
]); vi.clearAllMocks(); sessionStorage.clear(); mocks.schedule.mockImplementation(schedule); mocks.data.mockResolvedValue({ id: 4 }); });
afterEach(cleanup);
// Both rules used here, 15 days after November 20 and day 5 of the next month, give December 5.
function schedule({ json }: { json: { closing_date: string; due_rule: { type: string } } }) {
  const year = json.closing_date.slice(0, 4);
  return Promise.resolve({ closing_day: 20, due_rule: json.due_rule, cycles: [{ closing_date: json.closing_date, due_date: `${year}-12-05` }] });
}
function show() {
  render(<SpendSenseProvider locale="es-MX" currency="MXN"><OnboardingAccountForm /></SpendSenseProvider>);
}
async function next() { await userEvent.click(screen.getByRole("button", { name: "Continue" })); }
// Fills each name in one step: typing letter by letter is slow, and the cash review test covers it.
async function details(credit = false) {
  fireEvent.change(screen.getByRole("textbox", { name: /Account name/ }), { target: { value: "Everyday" } });
  fireEvent.change(screen.getByRole("textbox", { name: /Alias/ }), { target: { value: "Personal" } });
  if (credit) await userEvent.selectOptions(screen.getByRole("combobox", { name: /Account type/ }), "3");
}
async function pickDate(label: string, month: string, day: string) {
  await userEvent.click(screen.getByRole("button", { name: `Choose ${label.toLowerCase()}` }));
  const calendar = within(screen.getByRole("dialog"));
  await userEvent.selectOptions(calendar.getByRole("combobox", { name: "Month" }), month);
  await userEvent.click(calendar.getByRole("gridcell", { name: new RegExp(`^${day} `) }));
}
async function billing() {
  await pickDate("Statement closing date", "10", "20");
  fireEvent.change(screen.getByRole("spinbutton", { name: "Days after closing" }), { target: { value: "15" } });
  await userEvent.selectOptions(await screen.findByRole("combobox", { name: /Billing timezone/ }), "America/Mexico_City");
  expect(await screen.findByText(/Payment due: 15 calendar days after closing/)).toBeInTheDocument();
}
it("keeps shared details on type selection and through Back", async () => {
  show(); await details(true);
  expect(screen.getByRole("textbox", { name: /Account name/ })).toHaveValue("Everyday");
  expect(screen.queryByLabelText(/Statement closing date/)).not.toBeInTheDocument();
  await next();
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByRole("textbox", { name: /Alias/ })).toHaveValue("Personal");
  expect(mocks.data).not.toHaveBeenCalled();
});
it("preserves the card branch through Back and a visit to the cash branch", async () => {
  show(); await details(true); await next(); await billing();
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Account type/ }), "1");
  await next();
  // No currency is chosen for the person.
  await userEvent.click(screen.getByRole("checkbox", { name: /MXN/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /MXN opening balance/ }), { target: { value: "-125.50" } });
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Account type/ }), "3");
  await next();
  expect(screen.getByLabelText(/Statement closing date/)).toHaveValue("20 de noviembre");
  expect(await screen.findByRole("combobox", { name: /Billing timezone/ })).toHaveValue("America/Mexico_City");
  expect(mocks.data).not.toHaveBeenCalled();
});
it("preserves the cash branch through Back and a visit to the card branch", async () => {
  show(); await details(); await next();
  // No currency is chosen for the person.
  await userEvent.click(screen.getByRole("checkbox", { name: /MXN/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /MXN opening balance/ }), { target: { value: "-125.50" } });
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Account type/ }), "3");
  await next();
  expect(screen.getByLabelText(/Statement closing date/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Account type/ }), "1");
  await next();
  expect(screen.getByRole("textbox", { name: /MXN opening balance/ })).toHaveValue("-125.50");
  expect(mocks.data).not.toHaveBeenCalled();
});
it("reviews exact cash balances and only creates after final confirmation", async () => {
  show();
  await userEvent.type(screen.getByRole("textbox", { name: /Account name/ }), "Everyday");
  await userEvent.type(screen.getByRole("textbox", { name: /Alias/ }), "Personal");
  await next();
  // No currency is chosen for the person.
  await userEvent.click(screen.getByRole("checkbox", { name: /MXN/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /MXN opening balance/ }), { target: { value: "-125.50" } });
  await next();
  expect(screen.getByRole("heading", { name: "Review your account" })).toBeInTheDocument();
  expect(mocks.data).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() => expect(mocks.data).toHaveBeenCalledWith("accounts", { method: "POST", json: {
    name: "Everyday", alias: "Personal", account_type_id: 1,
    currencies: [{ currency_id: 1, is_primary: true, opening_balance: "-125.50" }],
  } }));
  expect(mocks.push).toHaveBeenCalledWith("/dashboard");
});
it("validates billing before review and sends the card contract with an idempotency key", async () => {
  show(); await details(true); await next(); await billing();
  fireEvent.change(screen.getByRole("combobox", { name: /Billing timezone/ }), { target: { value: "" } });
  fireEvent.submit(screen.getByRole("button", { name: "Continue" }).closest("form")!); expect(screen.getByText(/Choose a currency, a positive credit limit/)).toHaveTextContent("valid billing timezone");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Billing timezone/ }), "America/Mexico_City");
  await next(); expect(mocks.data).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() => expect(mocks.data).toHaveBeenCalledWith("accounts", { method: "POST", headers: { "Idempotency-Key": expect.any(String) }, json: {
    name: "Everyday", alias: "Personal", account_type_id: 3,
    currencies: [{ currency_id: 1, is_primary: true, opening_balance: "0" }],
    credit_card_settings: { credit_limit: null, closing_day: 20, due_rule: { type: "days_after_close", days: 15 }, billing_timezone: "America/Mexico_City" },
  } }));
});
it("locks an uncertain card creation and retries the original request unchanged", async () => {
  mocks.data.mockRejectedValueOnce(new ApiError(0, { code: "network_error", message: "Lost response" })).mockResolvedValue({ id: 4 });
  show(); await details(true); await next(); await billing(); await next();
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByRole("button", { name: "Back" })).toBeDisabled();
  await userEvent.click(await screen.findByRole("button", { name: "Retry original operation" }));
  await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
  expect(mocks.data.mock.calls[1]).toEqual(mocks.data.mock.calls[0]);
});

it("preserves both mode drafts and creates a fixed monthly rule", async () => {
  show(); await details(true); await next(); await billing();
  await userEvent.click(screen.getByRole("radio", {name:"Day of the month"}));
  await pickDate("Payment due date", "11", "5");
  expect(await screen.findByText(/Day 5 of the following month/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", {name:"Days after closing"}));
  expect(screen.getByRole("spinbutton",{name:"Days after closing"})).toHaveValue(15);
  await userEvent.click(screen.getByRole("radio", {name:"Day of the month"}));
  expect(screen.getByLabelText(/Payment due date/)).toHaveValue("5 de diciembre");
  expect(await screen.findByText(/Day 5 of the following month/)).toBeInTheDocument();
  await next();
  expect(screen.getByText(/Payment due: Day 5 of the following month/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button",{name:"Create account"}));
  await waitFor(()=>expect(mocks.data).toHaveBeenCalledWith("accounts",expect.objectContaining({json:expect.objectContaining({credit_card_settings:expect.objectContaining({closing_day:20,due_rule:{type:"day_of_month",day:5,month_offset:1}})})})));
});

it("does not continue to the review while the payment dates are unknown", async () => {
  show(); await details(true); await next(); await billing();
  mocks.schedule.mockRejectedValue(new ApiError(0, { code: "network_error", message: "Lost response" }));
  fireEvent.change(screen.getByRole("spinbutton", { name: "Days after closing" }), { target: { value: "16" } });
  await next();
  expect(screen.getByText(/payment dates are still loading/)).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Load again" })).toBeInTheDocument();
  await next();
  expect(screen.getByText(/payment dates could not be loaded/)).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Review your account" })).not.toBeInTheDocument();
  expect(mocks.data).not.toHaveBeenCalled();
});

it("chooses no currency for the person, and says which opening balance is wrong", async () => {
  show(); await details(); await next();
  expect(screen.getByRole("checkbox", { name: /MXN/ })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: /USD/ })).not.toBeChecked();
  await next();
  expect(await screen.findByText("Choose at least one currency and one primary currency.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("checkbox", { name: /USD/ }));
  await userEvent.click(screen.getByRole("checkbox", { name: /MXN/ }));
  expect(screen.getByRole("combobox", { name: /Primary currency/ })).toHaveTextContent("USD");
  fireEvent.change(screen.getByRole("textbox", { name: /MXN opening balance/ }), { target: { value: "1,000.00" } });
  await next();
  expect(screen.getByRole("textbox", { name: /MXN opening balance/ })).toBeInvalid();
  expect(screen.getByRole("textbox", { name: /USD opening balance/ })).toBeValid();
  expect(screen.getAllByText(/no commas or spaces/).length).toBeGreaterThan(0);
});
