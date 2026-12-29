import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { BudgetScreen } from "../features/budgets/screens/budget-screen";
import type { MonthBudget } from "../features/budgets/api/models";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn(), cardsEnabled: true }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: vi.fn() }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, accounts: [], cardsEnabled: mocks.cardsEnabled, currencies: [{ id: 1, code: "MXN", decimal_places: 2 }],
}) }));

const mxn = { currency_id: 1, currency_code: "MXN" };
let month: MonthBudget;
const patch = vi.fn();

beforeEach(() => {
  mocks.cardsEnabled = true;
  month = {
    month: "2027-01", timezone: "America/Mexico_City", saved: true, version: 3, items: [], unfinished_items: [], repeating_items: [],
    figures: [{ ...mxn, projected_money_left: "19700", available_now: "20000", reserve: "0", income_expected: "0",
      planned_expenses: "0", unpaid_expenses: "0", card_payments_due: "300", remaining_commitments: "300", health: "covered" }],
    accounts: [
      { account_id: 1, name: "Wallet", role: "available", balances: [{ ...mxn, balance: "20000" }] },
      { account_id: 2, name: "Savings", role: null, balances: [{ ...mxn, balance: "1000" }] },
    ],
    cards: [
      { ...mxn, account_id: 3, name: "Visa", payment_due: "300", closing_pending: true },
      { ...mxn, account_id: 4, name: "Amex", payment_due: "0", closing_pending: false },
    ],
  };
  patch.mockReset().mockImplementation(async (path: string, { role }: { role: "reserve" }) => {
    const id = Number(path.split("/").at(-1));
    month = { ...month, saved: true, version: 4, figures: [{ ...month.figures[0]!, reserve: "1000" }],
      accounts: month.accounts.map((account) => account.account_id === id ? { ...account, role } : account) };
    return { month: "2027-01", version: 4 };
  });
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { method: string; json: unknown }) => {
    if (options?.method === "PATCH") return patch(path, options.json);
    return path === "budget-settings" ? { setup_required: false, timezone: month.timezone, current_month: month.month } : month;
  });
});
afterEach(cleanup);

const show = () => render(<SpendSenseProvider locale="es-MX" currency="MXN"><BudgetScreen /></SpendSenseProvider>);
const role = async (account: string, name: string) =>
  within(await screen.findByRole("group", { name: `Role of ${account}` })).getByRole("radio", { name });
const save = (name: string) => userEvent.click(screen.getByRole("button", { name: `Save role of ${name}` }));

it("shows what is due on each card, and that a bill to close hides newer purchases", async () => {
  show();
  const cards = within(await screen.findByRole("region", { name: "Card payments due" }));
  expect(cards.getByText(/MXN.300\.00/)).toBeInTheDocument();
  expect(cards.getByText(/MXN.0\.00/)).toBeInTheDocument();
  expect(cards.getAllByText(/Newer purchases are missing/)).toHaveLength(1);
  expect(cards.getByRole("link", { name: "Review Visa bills" })).toHaveAttribute("href", "/accounts/3/statements");
});

it("does not link to card pages that are turned off", async () => {
  mocks.cardsEnabled = false;
  show();
  expect(await screen.findByText(/Newer purchases are missing/)).toBeInTheDocument();
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Repeating items", "Next months", "Past months", "Plan a purchase"]);
});

it("leaves the card section out when there are no cards", async () => {
  month.cards = [];
  show();
  await role("Wallet", "Available");
  expect(screen.queryByText("Card payments due")).not.toBeInTheDocument();
});

it("shows balances, and that money without a role is not counted", async () => {
  show();
  const accounts = within(await screen.findByRole("region", { name: "Accounts" }));
  expect(accounts.getByText(/MXN.20,000\.00/)).toBeInTheDocument();
  expect(accounts.getAllByText(/not counted until you choose a role/)).toHaveLength(1);
  expect(await role("Wallet", "Available")).toBeChecked();
  for (const name of ["Available", "Reserve", "Excluded"]) expect(await role("Savings", name)).not.toBeChecked();
});

it("saves a role only when asked, with the month's version, and shows the API's new figures", async () => {
  show();
  await userEvent.click(await role("Savings", "Reserve"));
  expect(patch).not.toHaveBeenCalled();
  await save("Savings");
  await waitFor(() => expect(screen.getAllByText(/MXN.1,000\.00/)).toHaveLength(2));
  expect(patch.mock.calls).toEqual([["budgets/2027-01/accounts/2", { role: "reserve", expected_version: 3 }]]);
  expect(await role("Savings", "Reserve")).toBeChecked();
  expect(await role("Savings", "Reserve")).toHaveFocus();
  expect(screen.queryByRole("button", { name: /Save role/ })).not.toBeInTheDocument();
});

it("shows the current role when it was changed in another tab, and then uses the new version", async () => {
  patch.mockImplementationOnce(async () => {
    month = { ...month, saved: true, version: 8, accounts: [{ ...month.accounts[0]!, role: "excluded" }, month.accounts[1]!] };
    throw new ApiError(409, { code: "budget_version_conflict" });
  });
  show();
  await userEvent.click(await role("Wallet", "Reserve"));
  await save("Wallet");
  expect(await screen.findByText(/changed in another tab/)).toBeInTheDocument();
  await waitFor(async () => expect(await role("Wallet", "Excluded")).toBeChecked());
  await userEvent.click(await role("Wallet", "Reserve"));
  await save("Wallet");
  await waitFor(() => expect(screen.queryByText(/changed in another tab/)).not.toBeInTheDocument());
  expect(patch).toHaveBeenLastCalledWith("budgets/2027-01/accounts/1", { role: "reserve", expected_version: 8 });
});

it("shows what is saved when the answer to a change is lost", async () => {
  const saved = patch.getMockImplementation()!;
  patch.mockImplementationOnce(async (...args) => { await saved(...args); throw new ApiError(0, { code: "network_error" }); });
  show();
  await userEvent.click(await role("Wallet", "Excluded"));
  await save("Wallet");
  expect(await screen.findByText(/The response was lost/)).toBeInTheDocument();
  await waitFor(async () => expect(await role("Wallet", "Excluded")).toBeChecked());
  expect(patch).toHaveBeenCalledOnce();
});
