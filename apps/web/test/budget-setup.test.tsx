import { afterEach, beforeEach, expect, it, vi, type Mock } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { BudgetScreen } from "../features/budgets/screens/budget-screen";
import type { MonthBudget } from "../features/budgets/api/models";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn(), accounts: [] as object[] }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: vi.fn() }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, accounts: mocks.accounts,
  currencies: [{ id: 1, code: "MXN", decimal_places: 2 }, { id: 2, code: "USD", decimal_places: 2 }],
}) }));

const account = (id: number, name: string, category = "transactional", status = "active") => ({ id, name, category, status });
const figures = (currency_id: number, currency_code: string, projected_money_left: string) => ({
  currency_id, currency_code, projected_money_left, available_now: "20000", reserve: "1000", income_expected: "10000.5",
  planned_expenses: "8000", unpaid_expenses: "8000", card_payments_due: "500", remaining_commitments: "8500", health: "covered" as const,
});
const forecast: MonthBudget = {
  month: "2027-01", timezone: "America/Mexico_City", saved: false, version: null, cards: [], items: [], unfinished_items: [], repeating_items: [],
  figures: [figures(1, "MXN", "21500.5"), { ...figures(2, "USD", "-40"), health: "needs_reserve" }],
  accounts: [{ account_id: 1, name: "Wallet", role: "available", balances: [] }],
};
const zones = [
  { id: "America/Mexico_City", name: "Mexico City", country_code: "MX" },
  { id: "America/New_York", name: "New York", country_code: "US" },
];

// A stand-in for the API: what it answers to reading, and one answer to each request that saves.
let month: MonthBudget | undefined;
let save: Mock<(path: string, json: unknown, key: string) => Promise<unknown>>;
const lost = () => new ApiError(0, { code: "network_error" });
const refused = (code: string, status = 409) => new ApiError(status, { code, message: `API: ${code}` });
const started = async () => { month = { ...forecast, saved: true, version: 1 }; return { month: "2027-01", version: 1 }; };

beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: new Date("2027-01-15T12:00:00Z") });
  month = undefined;
  save = vi.fn(started);
  mocks.accounts = [account(1, "Wallet"), account(2, "Savings", "savings"), account(3, "Visa", "credit"), account(4, "Old", "savings", "closed")];
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { json: unknown; headers: Record<string, string> }) => {
    if (options) return save(path, options.json, options.headers["Idempotency-Key"]!);
    if (path === "timezones") return zones;
    if (path === "budget-settings") return { setup_required: !month, timezone: null, current_month: month?.month ?? null };
    if (path === `budgets/${month?.month}`) return month;
    throw new Error(`Unexpected request: ${path}`);
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const show = () => render(<SpendSenseProvider locale="es-MX" currency="MXN"><BudgetScreen /></SpendSenseProvider>);
const role = async (account: string, name: string) =>
  within(await screen.findByRole("group", { name: new RegExp(`Role of ${account}`) })).getByRole("radio", { name });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
async function chooseRoles() {
  await userEvent.click(await role("Wallet", "Available"));
  await userEvent.click(await role("Savings", "Reserve"));
}
const setup = { timezone: "America/Mexico_City", account_roles: [{ account_id: 1, role: "available" }, { account_id: 2, role: "reserve" }] };

it("sets up with the browser's time zone and a role for each account that is not a card", async () => {
  show();
  expect(await screen.findByRole("combobox", { name: /Time zone/ })).toHaveValue("America/Mexico_City");
  expect(screen.getAllByRole("group", { name: /Role of/ })).toHaveLength(2);
  // Nothing is chosen in advance.
  for (const choice of screen.getAllByRole("radio")) expect(choice).not.toBeChecked();
  await chooseRoles();
  await press("Start budgeting");
  expect(await screen.findByRole("heading", { name: "MXN" })).toBeInTheDocument();
  expect(save.mock.calls).toEqual([["budget-settings", setup, expect.any(String)]]);
  expect(screen.queryByText(/Forecast/)).not.toBeInTheDocument();
  expect(sessionStorage).toHaveLength(0);
});

it("does not send setup until every account has a role", async () => {
  show();
  await userEvent.click(await role("Wallet", "Available"));
  await press("Start budgeting");
  expect(save).not.toHaveBeenCalled();
  expect(await role("Savings", "Reserve")).toBeInvalid();
});

it("explains the roles once, when asked", async () => {
  show();
  await role("Wallet", "Available");
  expect(screen.getByText(/setting aside/)).not.toBeVisible();
  await userEvent.click(screen.getByText("What do these mean?"));
  expect(screen.getByText(/setting aside/)).toBeVisible();
});

it("offers to add an account when none can have a role", async () => {
  mocks.accounts = [account(3, "Visa", "credit")];
  show();
  expect(await screen.findByRole("link", { name: "Add account" })).toHaveAttribute("href", "/accounts/new");
  expect(screen.queryByRole("button", { name: "Start budgeting" })).not.toBeInTheDocument();
});

it("retries a lost setup with the original request, also after loading the page again", async () => {
  save.mockRejectedValueOnce(lost());
  const first = show();
  await chooseRoles();
  await press("Start budgeting");
  expect(await screen.findByText(/may already be saved/)).toBeInTheDocument();
  expect(await role("Wallet", "Available")).toBeDisabled();
  first.unmount();
  show();
  expect(await role("Savings", "Reserve")).toBeChecked();
  // An expired session says nothing about the original.
  save.mockRejectedValueOnce(refused("unauthorized", 401));
  await press("Retry original request");
  await screen.findByText(/may already be saved/);
  await press("Retry original request");
  await screen.findByRole("heading", { name: "MXN" });
  const sent = save.mock.calls;
  expect(sent).toHaveLength(3);
  expect(sent[1]).toEqual(sent[0]);
  expect(sent[2]).toEqual(sent[0]);
  expect(sessionStorage).toHaveLength(0);
});

it("shows invalid input in the form, and sends the correction as a new request", async () => {
  save.mockRejectedValueOnce(new ApiError(400, { message: "Invalid", fieldErrors: { timezone: ["Not offered"] } }));
  show();
  await chooseRoles();
  await press("Start budgeting");
  expect(await screen.findByRole("combobox", { name: /Time zone/ })).toHaveAccessibleDescription("Not offered");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Time zone/ }), "America/New_York");
  await press("Start budgeting");
  await screen.findByRole("heading", { name: "MXN" });
  expect(save.mock.calls[1]![1]).toEqual({ ...setup, timezone: "America/New_York" });
  expect(save.mock.calls[1]![2]).not.toBe(save.mock.calls[0]![2]);
});

it("opens the month when setup was already done in another tab", async () => {
  save.mockImplementationOnce(async () => { await started(); throw refused("budget_already_set_up"); });
  show();
  await chooseRoles();
  await press("Start budgeting");
  expect(await screen.findByText(/already set up in another tab/)).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "MXN" })).toBeInTheDocument();
});

it("shows a forecast for each currency and saves nothing by looking", async () => {
  month = forecast;
  show();
  expect(await screen.findByText("Forecast · not saved")).toBeInTheDocument();
  const pesos = within(screen.getByRole("region", { name: "Figures in MXN" }));
  expect(pesos.getAllByRole("definition").map((node) => node.textContent!.replace(/\s/g, " "))).toEqual(
    ["MXN 21,500.50", "MXN 20,000.00", "MXN 10,000.50", "MXN 8,500.00", "MXN 1,000.00"]);
  expect(pesos.getByText("Covers the plan")).toBeInTheDocument();
  const dollars = within(screen.getByRole("region", { name: "Figures in USD" }));
  expect(dollars.getByText(/-USD.40\.00/)).toBeInTheDocument();
  expect(dollars.getByText("Needs your reserve")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Next months" })).toHaveAttribute("href", "/budgets/outlook");
  expect(screen.getByRole("link", { name: "Past months" })).toHaveAttribute("href", "/budgets/past");
  expect(save).not.toHaveBeenCalled();
});

it("lists the repeating items that starting the month will add", async () => {
  month = { ...forecast, repeating_items: [
    { type: "expense", name: "Rent", currency_id: 1, currency_code: "MXN", amount: "8000.5", expected_date: "2027-01-31" }] };
  show();
  const list = within(await screen.findByRole("region", { name: "Repeating items" }));
  expect(list.getByRole("listitem")).toHaveTextContent(/RentExpense · 31 ene.*MXN.8,000\.50/);
  expect(save).not.toHaveBeenCalled();
});

it("starts the month and asks only about accounts without a role", async () => {
  month = { ...forecast, accounts: [...forecast.accounts, { account_id: 2, name: "Savings", role: null, balances: [] }] };
  show();
  await userEvent.click(await role("Savings", "Excluded"));
  expect(screen.queryByRole("group", { name: /Wallet/ })).not.toBeInTheDocument();
  await press("Start this month");
  await waitFor(() => expect(screen.queryByText(/Forecast/)).not.toBeInTheDocument());
  expect(save.mock.calls).toEqual([["budgets", { month: "2027-01", account_roles: [{ account_id: 2, role: "excluded" }] }, expect.any(String)]]);
});

it("moves to the new month when the shown one has ended", async () => {
  month = forecast;
  save.mockImplementationOnce(async () => { month = { ...forecast, month: "2027-02" }; throw refused("budget_month_not_current"); });
  show();
  expect(await screen.findByText("enero de 2027")).toBeInTheDocument();
  await press("Start this month");
  expect(await screen.findByText("febrero de 2027")).toBeInTheDocument();
  expect(screen.getByText(/month has ended/)).toBeInTheDocument();
  month = { ...forecast, month: "2027-03" };
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(await screen.findByText("marzo de 2027")).toBeInTheDocument();
});

it("says the app is still in the month when only this device's clock has moved on", async () => {
  // The device is in February; the API is still in January, as a wrongly set clock or the first
  // minutes of a month can leave it.
  vi.setSystemTime(new Date("2027-02-02T12:00:00Z"));
  month = forecast;
  show();
  expect(await screen.findByText("enero de 2027 has ended. These are its last figures.")).toBeInTheDocument();
  // The API answers with the same month, so the old button could never do anything.
  await press("Show febrero de 2027");
  expect(await screen.findByText("The app is still in enero de 2027, although this device's clock says febrero de 2027.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Show febrero de 2027" })).not.toBeInTheDocument();
  // It can still be checked again, and it moves as soon as the API does.
  month = { ...forecast, month: "2027-02" };
  await press("Check again");
  expect(await screen.findByText(/This month ends on 28/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^(Show|Check)/ })).not.toBeInTheDocument();
});

it("keeps the figures and offers to try again when loading them again fails", async () => {
  month = forecast;
  show();
  await screen.findByText("Forecast · not saved");
  mocks.data.mockRejectedValueOnce(new Error("Offline"));
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(await screen.findByText("Offline")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "MXN" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Start this month" })).toBeDisabled();
  await press("Try again");
  await waitFor(() => expect(screen.getByRole("button", { name: "Start this month" })).toBeEnabled());
});

it("says that the month has ended without asking the API, and moves on only when asked", async () => {
  // The budget's time zone decides: this is already February in UTC, but not in Mexico City.
  vi.setSystemTime(new Date("2027-02-01T05:58:30Z"));
  month = forecast;
  show();
  expect(await screen.findByText(/This month ends on 31/)).toBeInTheDocument();
  // The line can be there a moment before its timer is.
  await act(async () => {});
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  const requests = mocks.data.mock.calls.length;
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(screen.getByText(/This month ends on 31/)).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(screen.getByText("enero de 2027 has ended. These are its last figures.")).toBeInTheDocument();
  expect(mocks.data.mock.calls).toHaveLength(requests);
  month = { ...forecast, month: "2027-02" };
  await press("Show febrero de 2027");
  expect(await screen.findByText(/This month ends on 28/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Show/ })).not.toBeInTheDocument();
  expect(document.activeElement).toHaveTextContent(/This month ends/);
});
