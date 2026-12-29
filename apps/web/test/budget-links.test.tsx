import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { BudgetScreen } from "../features/budgets/screens/budget-screen";
import type { BudgetItem, LinkableTransaction, MonthBudget } from "../features/budgets/api/models";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn(), request: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.request }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, accounts: [], cardsEnabled: false,
  currencies: [{ id: 1, code: "MXN", decimal_places: 2 }],
  categories: [{ id: 2, name: "Housing", type: "expense", status: "active" }],
}) }));

const rent: BudgetItem = { id: 7, version: 2, type: "expense", name: "Rent", category_id: 2, currency_id: 1, currency_code: "MXN",
  amount: "8000", expected_date: "2027-01-15", included: true, repeats: null, status: "unpaid", linked_amount: "0", on_card_amount: "0", unpaid_amount: "8000", links: [] };
// The API's answers, which the page must show as they are.
const partly: BudgetItem = { ...rent, status: "partially_paid", linked_amount: "5000", on_card_amount: "700", unpaid_amount: "3111",
  links: [{ id: 5, transaction_id: 9, description: "Landlord", transaction_date: "2027-01-10T18:00:00Z", amount: "5000", on_card: true, final_payment: false }] };
const row = (id: number, description: string): LinkableTransaction =>
  ({ id, description, account_name: "Wallet", transaction_date: "2027-01-10T18:00:00Z", amount: "6000", unlinked_amount: "5000.5" });
const account = (account_id: number, role: "available" | "reserve") => ({ account_id, role, name: `Account ${account_id}`, balances: [] });
const lost = () => new ApiError(0, { code: "network_error" });
let items: BudgetItem[];
let unfinished: BudgetItem[];
const carry = vi.fn();
const link = vi.fn();
const linkable = vi.fn();
const unlink = vi.fn();

beforeEach(() => {
  sessionStorage.clear();
  items = [rent];
  unfinished = [];
  carry.mockReset();
  link.mockReset().mockImplementation(async () => { items = [partly]; return { id: 5 }; });
  linkable.mockReset().mockResolvedValue({ data: [row(9, "Landlord"), row(10, "Groceries")], pagination: { has_more: false } });
  unlink.mockReset().mockImplementation(async () => { items = [rent]; });
  mocks.request.mockReset().mockImplementation(async (path: string) => path.startsWith("budget-links/") ? unlink(path) : linkable(path));
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { json: unknown; headers: Record<string, string> }) => {
    if (path === "budget-items/7/links") return link(options!.json, options!.headers["Idempotency-Key"]);
    if (path === "budgets/2027-01/carry-overs") return carry(options!.json);
    if (path === "budget-settings") return { setup_required: false, timezone: "America/Mexico_City", current_month: "2027-01" };
    return { month: "2027-01", timezone: "America/Mexico_City", saved: true, version: 1, accounts: [account(4, "available"), account(5, "reserve")], cards: [], figures: [], items, unfinished_items: unfinished, repeating_items: [] } satisfies MonthBudget;
  });
});
afterEach(cleanup);

const show = () => render(<SpendSenseProvider locale="es-MX" currency="MXN"><BudgetScreen /></SpendSenseProvider>);
const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
const amount = () => screen.getByLabelText(/^Amount to link/);
async function choose(name: RegExp) {
  await press("Link a transaction to Rent");
  await userEvent.click(await screen.findByRole("radio", { name }));
}

it("shows the API's status and amounts, and the transactions behind them", async () => {
  items = [partly];
  show();
  expect(await screen.findByText("Partly paid")).toBeInTheDocument();
  expect(screen.getByText(/Projected MXN.8,000\.00 · Real MXN.5,000\.00 · MXN.3,111\.00 left/)).toBeInTheDocument();
  expect(screen.getByText(/MXN.700\.00 of it was bought with a card/)).toBeInTheDocument();
  const list = within(screen.getByRole("list", { name: "Transactions for Rent" }));
  expect(list.getByRole("link", { name: "Landlord" })).toHaveAttribute("href", "/transactions/9?returnTo=/budgets");
});

it("says nothing of a card when none is involved", async () => {
  items = [{ ...partly, on_card_amount: "0", links: [{ ...partly.links[0]!, on_card: false, final_payment: false }] }];
  show();
  expect(await screen.findByText(/Real MXN.5,000\.00 · MXN.3,111\.00 left/)).toBeInTheDocument();
  expect(screen.queryByText(/bought with a card/)).not.toBeInTheDocument();
});

it("speaks of received money for income", async () => {
  items = [{ ...partly, type: "income", status: "paid", unpaid_amount: "0", on_card_amount: "0", links: [{ ...partly.links[0]!, on_card: false, final_payment: false }] }];
  show();
  expect(await screen.findByText("Received")).toBeInTheDocument();
  expect(screen.getByText(/Real MXN.5,000\.00 · MXN.0\.00 left/)).toBeInTheDocument();
});

it("opens the transaction form with what is left to pay", async () => {
  items = [partly];
  show();
  const href = (await screen.findByRole("link", { name: "Record payment for Rent" })).getAttribute("href")!;
  expect(Object.fromEntries(new URLSearchParams(href.split("?")[1]))).toEqual({ budget_item_id: "7", description: "Rent", type: "expense",
    amount: "3111", currency_id: "1", category_id: "2", accounts: "4", returnTo: "/budgets" });
});

it("links part of a transaction, starting from all that is left of it", async () => {
  show();
  expect(await screen.findByText("Unpaid")).toBeInTheDocument();
  await choose(/Landlord/);
  expect(amount()).toHaveValue("5000.5");
  await userEvent.clear(amount());
  await userEvent.type(amount(), "10.005");
  await press("Link");
  expect(await screen.findByText(/at most 2 decimal places/)).toBeInTheDocument();
  expect(link).not.toHaveBeenCalled();
  await userEvent.clear(amount());
  await userEvent.type(amount(), "5000");
  await press("Link");
  await closed();
  expect(link.mock.calls).toEqual([[{ transaction_id: 9, amount: "5000" }, expect.any(String)]]);
  expect(await screen.findByText("Partly paid")).toBeInTheDocument();
  expect(sessionStorage).toHaveLength(0);
});

it("asks whether a lower payment is the final one, and marks it", async () => {
  link.mockImplementation(async () => {
    items = [{ ...partly, status: "paid", unpaid_amount: "0", links: [{ ...partly.links[0]!, final_payment: true }] }];
    return { id: 5 };
  });
  show();
  // Before any payment, both amounts are already there.
  expect(await screen.findByText(/Projected MXN.8,000\.00 · Real MXN.0\.00 · MXN.8,000\.00 left/)).toBeInTheDocument();
  await choose(/Landlord/);
  const box = () => screen.getByRole("checkbox", { name: "This is the final payment" });
  expect(box()).not.toBeChecked();
  await userEvent.click(box());
  // With all that is left, there is nothing to ask, and an old answer is not sent.
  await userEvent.clear(amount());
  await userEvent.type(amount(), "8000");
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  await userEvent.clear(amount());
  await userEvent.type(amount(), "7999.99");
  expect(box()).toBeChecked();
  await press("Link");
  await closed();
  expect(link.mock.calls).toEqual([[{ transaction_id: 9, amount: "7999.99", final_payment: true }, expect.any(String)]]);
  expect(await screen.findByText(/· Final payment/)).toBeInTheDocument();
});

it("loads older transactions, and a failed page can be tried again", async () => {
  linkable.mockReset()
    .mockResolvedValueOnce({ data: [row(9, "Landlord")], pagination: { has_more: true } })
    .mockRejectedValueOnce(lost())
    .mockResolvedValueOnce({ data: [row(9, "Landlord"), row(3, "Deposit")], pagination: { has_more: false } });
  show();
  await press("Link a transaction to Rent");
  await press("Show older transactions");
  await press("Try again");
  expect(await screen.findByRole("radio", { name: /Deposit/ })).toBeInTheDocument();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  expect(linkable.mock.calls.map(([path]) => path.split("offset=")[1])).toEqual(["0", "1", "1"]);
});

it("says when no transaction fits", async () => {
  linkable.mockResolvedValue({ data: [], pagination: { has_more: false } });
  show();
  await press("Link a transaction to Rent");
  expect(await screen.findByText("No expense in MXN has an amount left to link.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Link" })).toBeDisabled();
});

it("saves one link when the answer is lost and the page is loaded again", async () => {
  link.mockRejectedValueOnce(lost());
  const first = show();
  await choose(/Landlord/);
  await press("Link");
  expect(await screen.findByText(/may already be saved/)).toBeInTheDocument();
  first.unmount();
  show();
  expect(await screen.findByRole("dialog", { name: /Link MXN.5,000\.50 to Rent/ })).toBeInTheDocument();
  await press("Retry original request");
  await closed();
  expect(link.mock.calls[1]).toEqual(link.mock.calls[0]);
  expect(sessionStorage).toHaveLength(0);
});

it("explains a refusal and shows the current values", async () => {
  link.mockImplementationOnce(async () => { items = [partly]; throw new ApiError(409, { code: "budget_link_too_large" }); });
  show();
  await choose(/Landlord/);
  await press("Link");
  await closed();
  expect(screen.getByText(/does not have that much left to link/)).toBeInTheDocument();
  expect(await screen.findByText("Partly paid")).toBeInTheDocument();
});

it("unlinks a transaction and keeps the focus on the page", async () => {
  items = [partly];
  show();
  await press("Unlink Landlord from Rent");
  const question = () => within(screen.getByRole("dialog", { name: "Unlink “Landlord” from “Rent”?" }));
  expect(question().getByText(/MXN.5,000\.00 will no longer count/)).toBeInTheDocument();
  await press("Keep it");
  await closed();
  expect(unlink).not.toHaveBeenCalled();
  await press("Unlink Landlord from Rent");
  await userEvent.click(question().getByRole("button", { name: "Unlink" }));
  await closed();
  expect(await screen.findByText("Unpaid")).toBeInTheDocument();
  expect(unlink.mock.calls).toEqual([["budget-links/5"]]);
  expect(screen.queryByRole("list", { name: "Transactions for Rent" })).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Expenses" })).toHaveFocus();
});

const late: BudgetItem = { ...partly, id: 4, version: 3, expected_date: "2026-12-05" };

it("tells apart two unfinished items of the same name", async () => {
  unfinished = [late, { ...late, id: 15, expected_date: "2026-12-31" }];
  show();
  expect(await screen.findByRole("checkbox", { name: /^Choose Rent \(.*31.*\) \(diciembre de 2026\)$/ })).toBeInTheDocument();
  const names = screen.getAllByRole("checkbox").map((box) => box.getAttribute("aria-label")).filter(Boolean);
  expect(new Set(names).size).toBe(2);
});

it("carries over what the last month left, apart from this month's item of the same name", async () => {
  unfinished = [late];
  carry.mockImplementation(async () => { items = [rent, { ...late, expected_date: "2027-01-10" }]; unfinished = []; });
  show();
  const left = within(await screen.findByRole("region", { name: "Left from diciembre de 2026" }));
  expect(left.getByRole("heading", { name: "Rent" })).toBeInTheDocument();
  // What is left of it, not the whole plan.
  expect(left.getByText(/^MXN.3,111\.00$/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("checkbox", { name: "Choose Rent (diciembre de 2026)" }));
  await press("Carry over selected");
  // Both are called the same now, so the date tells their buttons apart.
  expect(await screen.findAllByRole("heading", { name: "Rent" })).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Edit Rent (15 ene)" })).toBeInTheDocument();
  expect(carry.mock.calls).toEqual([[{ items: [{ id: 4, expected_version: 3 }] }]]);
  expect(screen.queryByRole("region", { name: /^Left from/ })).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Expenses" })).toHaveFocus();
  await press("Remove Rent (10 ene)");
  expect(await screen.findByRole("dialog", { name: "Remove “Rent (10 ene)”?" })).toBeInTheDocument();
});

it("says why an item could not be carried over", async () => {
  unfinished = [late];
  carry.mockImplementation(async () => { unfinished = []; throw new ApiError(409, { code: "budget_nothing_to_carry_over" }); });
  show();
  await screen.findByRole("region", { name: "Left from diciembre de 2026" });
  await userEvent.click(screen.getByRole("checkbox", { name: "Choose Rent (diciembre de 2026)" }));
  await press("Carry over selected");
  expect(await screen.findByText(/none was carried over/)).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("region", { name: /^Left from/ })).not.toBeInTheDocument());
});

it("tries once more by itself with the items that did not change", async () => {
  const water = { ...late, id: 5, version: 1, name: "Water" };
  const phone = { ...late, id: 6, version: 2, name: "Phone" };
  unfinished = [late, water, phone];
  // Water got another amount and the phone was paid, both on another device.
  carry.mockImplementationOnce(async () => {
    unfinished = [late, { ...water, version: 2, unpaid_amount: "900" }];
    throw new ApiError(409, { code: "budget_version_conflict" });
  }).mockImplementationOnce(async () => { unfinished = unfinished.slice(1); });
  show();
  await userEvent.click(await screen.findByRole("checkbox", { name: "Select all" }));
  await press("Carry over selected");
  expect(await screen.findByText("1 item was carried over. “Water” changed, so check it and carry it over again. Nothing is left to carry over of “Phone”.")).toBeInTheDocument();
  expect(carry).toHaveBeenCalledTimes(2);
  expect(carry.mock.calls[1]).toEqual([{ items: [{ id: 4, expected_version: 3 }] }]);
  // It waits, ticked, with the amount that is saved now.
  expect(await screen.findByRole("checkbox", { name: "Choose Water (diciembre de 2026)" })).toBeChecked();
  expect(screen.getAllByText(/MXN.900\.00/)[0]).toBeInTheDocument();
});

it("looks at what is saved before it repeats a carryover whose answer was lost", async () => {
  unfinished = [late];
  carry.mockImplementationOnce(async () => { unfinished = []; items = [rent, late]; throw lost(); });
  show();
  await userEvent.click(await screen.findByRole("checkbox", { name: "Choose Rent (diciembre de 2026)" }));
  await press("Carry over selected");
  await waitFor(() => expect(screen.queryByRole("region", { name: /^Left from/ })).not.toBeInTheDocument());
  expect(carry).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/response was lost/)).not.toBeInTheDocument();
});

it("sends a carryover that never arrived again, but not more than once", async () => {
  unfinished = [late];
  carry.mockRejectedValue(lost());
  show();
  await userEvent.click(await screen.findByRole("checkbox", { name: "Choose Rent (diciembre de 2026)" }));
  await press("Carry over selected");
  expect(await screen.findByText(/response was lost/)).toBeInTheDocument();
  expect(carry).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("checkbox", { name: "Choose Rent (diciembre de 2026)" })).toBeChecked();
});

it("does not try again when the month has ended", async () => {
  unfinished = [late];
  carry.mockRejectedValue(new ApiError(409, { code: "budget_month_not_current" }));
  show();
  await userEvent.click(await screen.findByRole("checkbox", { name: "Choose Rent (diciembre de 2026)" }));
  await press("Carry over selected");
  expect(await screen.findByText(/The month has ended/)).toBeInTheDocument();
  expect(carry).toHaveBeenCalledTimes(1);
});

it("records or links a late payment without moving the item", async () => {
  unfinished = [late];
  const send = mocks.data.getMockImplementation()!;
  mocks.data.mockImplementation(async (path: string, options) => {
    if (path !== "budget-items/4/links") return send(path, options);
    unfinished = [];
    return link(options.json);
  });
  show();
  const href = (await screen.findByRole("link", { name: "Record payment for Rent (diciembre de 2026)" })).getAttribute("href")!;
  expect(new URLSearchParams(href.split("?")[1]).get("budget_item_id")).toBe("4");
  await press("Link a transaction to Rent (diciembre de 2026)");
  await userEvent.click(await screen.findByRole("radio", { name: /Groceries/ }));
  await press("Link");
  await closed();
  expect(link).toHaveBeenCalledWith({ transaction_id: 10, amount: "5000.5" });
  await waitFor(() => expect(screen.queryByRole("region", { name: /^Left from/ })).not.toBeInTheDocument());
});

it("carries over several at once, all of them or only what is chosen", async () => {
  const water = { ...late, id: 5, version: 1, name: "Water" };
  const phone = { ...late, id: 6, version: 2, name: "Phone" };
  unfinished = [late, water, phone];
  carry.mockImplementation(async () => { unfinished = [phone]; });
  show();
  const box = (name: string) => screen.getByRole("checkbox", { name });
  const button = await screen.findByRole("button", { name: "Carry over selected" });
  expect(button).toBeDisabled();
  await userEvent.click(box("Select all"));
  expect(box("Choose Phone (diciembre de 2026)")).toBeChecked();
  await userEvent.click(box("Choose Phone (diciembre de 2026)"));
  expect(box("Select all")).not.toBeChecked();
  await userEvent.click(button);
  await waitFor(() => expect(screen.queryByRole("checkbox", { name: "Select all" })).not.toBeInTheDocument());
  expect(carry.mock.calls).toEqual([[{ items: [{ id: 4, expected_version: 3 }, { id: 5, expected_version: 1 }] }]]);
  expect(box("Choose Phone (diciembre de 2026)")).not.toBeChecked();
});
