import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { BudgetScreen } from "../features/budgets/screens/budget-screen";
import type { BudgetItem, MonthBudget } from "../features/budgets/api/models";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn(), request: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.request }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, accounts: [], cardsEnabled: false,
  currencies: [{ id: 1, code: "MXN", decimal_places: 2 }, { id: 2, code: "USD", decimal_places: 2 }],
  categories: [
    { id: 1, name: "Salary", type: "income", status: "active" },
    { id: 2, name: "Housing", type: "expense", status: "active" },
    { id: 3, name: "Old", type: "expense", status: "inactive" },
  ],
}) }));

const rent: BudgetItem = { id: 7, version: 2, type: "expense", name: "Rent", category_id: 2, currency_id: 1, currency_code: "MXN",
  amount: "8000.5", expected_date: "2027-01-15", included: true, repeats: null,
  status: "unpaid", linked_amount: "0", on_card_amount: "0", unpaid_amount: "8000.5", links: [] };
const lost = () => new ApiError(0, { code: "network_error" });
let items: BudgetItem[];
let month: string;
let cards: MonthBudget["cards"];
let currencies: [number, string][];
const add = vi.fn();
const change = vi.fn();
const repeat = vi.fn();
const monthly = { template_id: 3, every: "month", day: 31, second_day: null, month: null } as const;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  currencies = [[1, "MXN"]];
  items = [rent];
  cards = [];
  month = "2027-01";
  add.mockReset().mockImplementation(async (json: BudgetItem) => {
    items = [...items, { ...rent, ...json, id: 8, version: 1, currency_code: "MXN" }];
    return { id: 8, version: 1 };
  });
  repeat.mockReset().mockImplementation(async ({ template }) => {
    items = [...items, { ...rent, ...template, id: 8, repeats: { ...monthly, ...template } }];
    return { id: 3, version: 1 };
  });
  change.mockReset().mockImplementation(async (json: Partial<BudgetItem>) => {
    items = items.map((item) => item.id === 7 ? { ...item, ...json, version: item.version + 1 } : item);
  });
  mocks.request.mockReset().mockImplementation(async () => { items = items.filter((item) => item.id !== 7); });
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { method: string; json: BudgetItem; headers: Record<string, string> }) => {
    if (/^budgets\/.*\/items$/.test(path)) return add(options!.json, options!.headers["Idempotency-Key"]);
    if (path === "budget-templates") return repeat(options!.json, options!.headers["Idempotency-Key"]);
    if (path === "budget-items/7") return change(options!.json);
    if (path === "budget-settings") return { setup_required: false, timezone: "America/Mexico_City", current_month: month };
    // The API's figure, not a sum made by the page.
    const figures = currencies.map(([currency_id, currency_code]) => ({ currency_id, currency_code, projected_money_left: `${items.filter((i) => i.included).length}111`, available_now: "1",
      reserve: "2", income_expected: "3", planned_expenses: "4", unpaid_expenses: "4", card_payments_due: "5", remaining_commitments: "6", health: "covered" as const }));
    return { month, timezone: "America/Mexico_City", saved: true, version: 1, accounts: [], cards, figures, items, unfinished_items: [], repeating_items: [] } satisfies MonthBudget;
  });
});
afterEach(cleanup);

const show = () => render(<SpendSenseProvider locale="es-MX" currency="MXN"><BudgetScreen /></SpendSenseProvider>);
const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));
const field = (name: RegExp) => screen.getByLabelText(name);
// Buttons ignore clicks, but keep the focus, while the current values load.
const ready = (name: string) => waitFor(() => expect(screen.getByRole("button", { name })).toHaveAttribute("aria-disabled", "false"));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
async function type(name: RegExp, text: string) {
  await userEvent.clear(field(name));
  await userEvent.type(field(name), text);
}
async function fillFood() {
  await type(/^Name/, " Food ");
  await userEvent.selectOptions(field(/^Category/), "Housing");
  await type(/^Amount/, "150.25");
  await press("Choose expected date");
  await userEvent.click(await screen.findByRole("gridcell", { name: "20 de enero de 2027" }));
  await waitFor(() => expect(screen.queryByRole("grid")).not.toBeInTheDocument());
}
const food = { type: "expense", name: "Food", category_id: 2, currency_id: 1, amount: "150.25", expected_date: "2027-01-20", included: true };

it("lists income and expenses apart, each with its category, date and amount", async () => {
  show();
  const expenses = within(await screen.findByRole("region", { name: "Expenses" }));
  expect(expenses.getByRole("heading", { name: "Rent" })).toBeInTheDocument();
  expect(expenses.getByText(/^MXN.8,000\.50$/)).toBeInTheDocument();
  expect(expenses.getByText(/Housing · 15 ene/)).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Income" })).getByText("No income planned yet.")).toBeInTheDocument();
});

it("adds an expense, offering only active categories of its type and days in the month", async () => {
  show();
  await press("Add expense");
  expect(within(field(/^Category/)).getAllByRole("option").map((option) => option.textContent)).toEqual(["Choose a category", "Housing"]);
  await fillFood();
  await press("Save");
  await closed();
  expect(add.mock.calls).toEqual([[food, expect.any(String)]]);
  expect(await screen.findByRole("heading", { name: "Food" })).toBeInTheDocument();
  expect(sessionStorage).toHaveLength(0);
});

const planFood = { type: "expense", name: "Food", category_id: 2, currency_id: 1, amount: "150.25" };
async function fillRepeating() {
  await press("Add expense");
  await type(/^Name/, "Food");
  await userEvent.selectOptions(field(/^Category/), "Housing");
  await type(/^Amount/, "150.25");
}

it("adds something that repeats, for this month and the next ones", async () => {
  show();
  await fillRepeating();
  await userEvent.selectOptions(field(/^Repeats/), "Every month");
  // The day takes the place of the date.
  expect(screen.queryByRole("button", { name: "Choose expected date" })).not.toBeInTheDocument();
  await userEvent.selectOptions(field(/^Day/), "Last day");
  await press("Save");
  await closed();
  expect(repeat.mock.calls).toEqual([[{ template: { ...planFood, every: "month", day: 31, second_day: null, month: null }, add_to_month: "2027-01" }, expect.any(String)]]);
  expect(await screen.findByText("Every month")).toBeInTheDocument();
  expect(add).not.toHaveBeenCalled();
});

it("opens filled in for a purchase the person decided on, and only once", async () => {
  window.history.replaceState(null, "", "/budgets?add=expense&amount=1200.5&currency_id=1");
  const first = show();
  expect(await screen.findByRole("dialog", { name: "Add expense" })).toBeInTheDocument();
  expect(field(/^Amount/)).toHaveValue("1200.5");
  expect(field(/^Currency/)).toHaveDisplayValue("MXN");
  await press("Cancel");
  await closed();
  expect(screen.getByRole("heading", { name: "Expenses" })).toHaveFocus();
  expect(window.location.search).toBe("");
  await press("Add expense");
  expect(field(/^Amount/)).toHaveValue("");
  first.unmount();
  show();
  await ready("Exclude Rent");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("asks for two different days, twice a month", async () => {
  show();
  await fillRepeating();
  await userEvent.selectOptions(field(/^Repeats/), "Twice a month");
  await userEvent.selectOptions(field(/^First day/), "15");
  expect(within(field(/^Second day/)).queryByRole("option", { name: "15" })).not.toBeInTheDocument();
  await press("Save");
  expect(repeat).not.toHaveBeenCalled();
  await userEvent.selectOptions(field(/^Second day/), "Last day");
  await press("Save");
  await closed();
  expect(repeat.mock.calls[0]![0].template).toMatchObject({ every: "half_month", day: 15, second_day: 31, month: null });
});

it("says when something yearly comes, when it is not this month", async () => {
  show();
  await fillRepeating();
  await userEvent.selectOptions(field(/^Repeats/), "Every year");
  await userEvent.selectOptions(field(/^Month/), "diciembre");
  await userEvent.selectOptions(field(/^Day/), "15");
  await press("Save");
  await closed();
  expect(repeat.mock.calls[0]![0].template).toMatchObject({ every: "year", day: 15, second_day: null, month: 12 });
  expect(screen.getByText("“Food” was saved. It comes every year in diciembre.")).toBeInTheDocument();
});

it("asks again for the second day when the first one takes it", async () => {
  show();
  await fillRepeating();
  await userEvent.selectOptions(field(/^Repeats/), "Twice a month");
  await userEvent.selectOptions(field(/^Second day/), "15");
  await userEvent.selectOptions(field(/^First day/), "15");
  expect(field(/^Second day/)).toHaveValue("");
  await press("Save");
  expect(field(/^Second day/)).toBeInvalid();
  expect(repeat).not.toHaveBeenCalled();
});

it("retries something that repeats as it was", async () => {
  repeat.mockRejectedValueOnce(lost());
  const first = show();
  await fillRepeating();
  await userEvent.selectOptions(field(/^Repeats/), "Every month");
  await userEvent.selectOptions(field(/^Day/), "5");
  await press("Save");
  await screen.findByText(/may already be saved/);
  first.unmount();
  show();
  expect(await screen.findByLabelText(/^Day/)).toHaveDisplayValue("5");
  await press("Retry original request");
  await closed();
  expect(repeat.mock.calls[1]).toEqual(repeat.mock.calls[0]);
});

it("changes an item that repeats for its month only, unless the person chooses otherwise", async () => {
  items = [{ ...rent, repeats: monthly }];
  show();
  await press("Edit Rent");
  expect(screen.queryByLabelText(/^Repeats/)).not.toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Only enero de 2027" })).toBeChecked();
  await type(/^Amount/, "9000");
  await press("Save");
  await closed();
  expect(change.mock.calls[0]![0]).not.toHaveProperty("from_now_on");
  await ready("Edit Rent");
  await press("Edit Rent");
  await userEvent.click(screen.getByRole("radio", { name: "From now on" }));
  await press("Save");
  // The API copies only what changes now, so saving this would do nothing to later months.
  expect(await screen.findByText(/Nothing changed here/)).toBeInTheDocument();
  expect(change).toHaveBeenCalledTimes(1);
  await type(/^Amount/, "9500");
  await press("Save");
  await closed();
  expect(change.mock.calls[1]![0]).toMatchObject({ amount: "9500", expected_version: 3, from_now_on: true });
});

it.each([["Only this month", ""], ["From now on", "&from_now_on=true"]])("removes an item that repeats: %s", async (choice, query) => {
  items = [{ ...rent, repeats: monthly }];
  show();
  await press("Remove Rent");
  await press(choice);
  await closed();
  expect(mocks.request.mock.calls).toEqual([[`budget-items/7?expected_version=2${query}`, { method: "DELETE" }]]);
});

it("does not send an incomplete item or an amount the currency cannot have", async () => {
  show();
  await press("Add income");
  await press("Save");
  expect(field(/^Name/)).toBeInvalid();
  await type(/^Name/, "Pay");
  await userEvent.selectOptions(field(/^Category/), "Salary");
  await type(/^Amount/, "10.005");
  await press("Save");
  expect(await screen.findByText(/at most 2 decimal places/)).toBeInTheDocument();
  await type(/^Amount/, "10");
  await press("Save");
  expect(await screen.findByText("Choose the expected date.")).toBeInTheDocument();
  expect(add).not.toHaveBeenCalled();
});

it("adds one item when the answer is lost and the page is loaded again", async () => {
  add.mockRejectedValueOnce(lost());
  const first = show();
  await press("Add expense");
  await fillFood();
  await press("Save");
  expect(await screen.findByText(/may already be saved/)).toBeInTheDocument();
  expect(field(/^Name/)).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  first.unmount();
  show();
  expect(await screen.findByLabelText(/^Name/)).toHaveValue("Food");
  await press("Retry original request");
  await closed();
  expect(add.mock.calls[1]).toEqual(add.mock.calls[0]);
  expect(sessionStorage).toHaveLength(0);
});

it("keeps the form open when the API refuses the input, and starts clean the next time", async () => {
  add.mockRejectedValueOnce(new ApiError(400, { code: "category_unavailable", message: "Category is unavailable" }));
  show();
  await press("Add expense");
  await fillFood();
  await press("Save");
  expect(await screen.findByText("Category is unavailable")).toBeInTheDocument();
  expect(field(/^Name/)).toHaveValue(" Food ");
  await press("Cancel");
  await closed();
  await press("Add expense");
  expect(screen.queryByText("Category is unavailable")).not.toBeInTheDocument();
});

it("says why when a retry after loading the page again is refused", async () => {
  add.mockRejectedValueOnce(lost()).mockRejectedValueOnce(new ApiError(400, { code: "category_unavailable", message: "Category is unavailable" }));
  const first = show();
  await press("Add expense");
  await fillFood();
  await press("Save");
  await screen.findByText(/may already be saved/);
  first.unmount();
  show();
  await press("Retry original request");
  expect(await screen.findByText("Category is unavailable")).toBeInTheDocument();
  expect(field(/^Name/)).toHaveValue("Food");
  expect(field(/^Name/)).toBeEnabled();
});

it("can still find out about an item whose month ended before the answer arrived", async () => {
  add.mockRejectedValueOnce(lost());
  const first = show();
  await press("Add expense");
  await fillFood();
  await press("Save");
  await screen.findByText(/may already be saved/);
  first.unmount();
  month = "2027-02";
  show();
  add.mockRejectedValueOnce(new ApiError(409, { code: "budget_month_not_current" }));
  await press("Retry original request");
  await closed();
  expect(screen.getByText(/month has ended/)).toBeInTheDocument();
  expect(mocks.data.mock.calls.filter(([path]) => /items$/.test(path)).map(([path]) => path)).toEqual(["budgets/2027-01/items", "budgets/2027-01/items"]);
  expect(sessionStorage).toHaveLength(0);
});

it("says where an item went when it was saved in a month that has ended", async () => {
  add.mockRejectedValueOnce(lost()).mockResolvedValueOnce({ id: 8, version: 1 });
  const first = show();
  await press("Add expense");
  await fillFood();
  await press("Save");
  await screen.findByText(/may already be saved/);
  first.unmount();
  month = "2027-02";
  show();
  await press("Retry original request");
  await closed();
  expect(screen.getByText("“Food” was saved in enero de 2027, which has ended.")).toBeInTheDocument();
  await ready("Exclude Rent");
  await press("Exclude Rent");
  await waitFor(() => expect(screen.queryByText(/which has ended/)).not.toBeInTheDocument());
});

it("asks for the currency the first time, and then starts with the one used last", async () => {
  currencies = [[1, "MXN"], [2, "USD"]];
  show();
  await press("Add expense");
  expect(field(/^Currency/)).toHaveValue("");
  await fillFood();
  await press("Save");
  expect(add).not.toHaveBeenCalled();
  await userEvent.selectOptions(field(/^Currency/), "USD");
  await press("Save");
  await closed();
  await ready("Add income");
  await press("Add income");
  expect(field(/^Currency/)).toHaveValue("2");
});

it("still adds an item when the browser blocks its storage for the currency", async () => {
  const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => { throw new DOMException("Blocked", "SecurityError"); });
  show();
  await press("Add expense");
  await fillFood();
  await press("Save");
  await closed();
  expect(add).toHaveBeenCalledOnce();
  blocked.mockRestore();
});

it("edits an item from the version that was opened", async () => {
  show();
  await press("Edit Rent");
  expect(screen.queryByRole("radio", { name: "From now on" })).not.toBeInTheDocument();
  expect(field(/^Amount/)).toHaveValue("8000.5");
  await type(/^Amount/, "9000");
  await press("Save");
  await closed();
  const { type: kind, name, category_id, currency_id, expected_date, included } = rent;
  expect(change.mock.calls).toEqual([[{ type: kind, name, category_id, currency_id, expected_date, included, amount: "9000", expected_version: 2 }]]);
  expect(await screen.findByText(/^MXN.9,000\.00$/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Edit Rent" })).toHaveFocus();
});

it("keeps the category of an item when it is no longer active", async () => {
  items = [{ ...rent, category_id: 3 }];
  show();
  await press("Edit Rent");
  expect(field(/^Category/)).toHaveDisplayValue("Old (inactive)");
});

it("shows the current values when the item changed in another tab", async () => {
  change.mockImplementationOnce(async () => {
    items = [{ ...rent, version: 5, amount: "7000" }];
    throw new ApiError(409, { code: "budget_version_conflict" });
  });
  show();
  await press("Edit Rent");
  await type(/^Amount/, "9000");
  await press("Save");
  await closed();
  expect(screen.getByText(/changed in another tab/)).toBeInTheDocument();
  expect(await screen.findByText(/^MXN.7,000\.00$/)).toBeInTheDocument();
  await ready("Exclude Rent");
  await press("Exclude Rent");
  expect(change).toHaveBeenLastCalledWith({ included: false, expected_version: 5 });
});

it("shows what was saved when the answer to an edit is lost", async () => {
  const save = change.getMockImplementation()!;
  change.mockImplementationOnce(async (json) => { await save(json); throw lost(); });
  show();
  await press("Edit Rent");
  await type(/^Amount/, "9000");
  await press("Save");
  await closed();
  expect(screen.getByText(/The response was lost/)).toBeInTheDocument();
  expect(await screen.findByText(/^MXN.9,000\.00$/)).toBeInTheDocument();
  expect(change).toHaveBeenCalledOnce();
});

it("excludes and includes an item, which stays listed with the API's new figures", async () => {
  show();
  expect(await screen.findByText(/MXN.1,111\.00/)).toBeInTheDocument();
  await press("Exclude Rent");
  expect(await screen.findByText("Excluded")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Rent" })).toBeInTheDocument();
  expect(screen.getByText(/MXN.111\.00/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Include Rent" })).toHaveFocus();
  await ready("Include Rent");
  await press("Include Rent");
  await waitFor(() => expect(screen.queryByText("Excluded")).not.toBeInTheDocument());
});

it("asks before removing, and keeps the focus on the page afterwards", async () => {
  show();
  await press("Remove Rent");
  await press("Keep it");
  await closed();
  expect(mocks.request).not.toHaveBeenCalled();
  await press("Remove Rent");
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Remove" }));
  await closed();
  expect(mocks.request.mock.calls).toEqual([["budget-items/7?expected_version=2", { method: "DELETE" }]]);
  expect(await screen.findByText(/No expenses planned yet/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Expenses" })).toHaveFocus();
});

it("points to the card payments only when there is a card", async () => {
  items = [];
  show();
  expect(await screen.findByText("No expenses planned yet.")).toBeInTheDocument();
  expect(screen.queryByText(/Card payments are listed below/)).not.toBeInTheDocument();
  cleanup();
  cards = [{ currency_id: 1, currency_code: "MXN", account_id: 3, name: "Visa", payment_due: "300", closing_pending: false }];
  show();
  expect(await screen.findByText("No expenses planned yet. Card payments are listed below.")).toBeInTheDocument();
  expect(screen.getByText("No income planned yet.")).toBeInTheDocument();
});
