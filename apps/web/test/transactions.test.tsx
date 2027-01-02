import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { TransactionDetail, TransactionForm } from "../components/finance/transactions";
import { ApiError } from "../lib/api/client";
import { recordHref } from "../lib/planned-item";

const mocks = vi.hoisted(() => ({
  data: vi.fn(),
  request: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: vi.fn() }),
  useSearchParams: () => mocks.params,
  usePathname: () => "/transactions",
}));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.request }));
vi.mock("../components/finance/workspace", async (original) => {
  const currency = (id: number, code: string) => ({
    currency_id: id, code, decimal_places: 2, status: "active", is_primary: id === 1, balance: "0",
  });
  return {
    ...(await original<typeof import("../components/finance/workspace")>()),
    useFinance: () => ({
      refresh: mocks.refresh,
      userId: 1,
      cardsEnabled: false,
      currencies: [
        { id: 1, code: "MXN", name: "Peso", decimal_places: 2 },
        { id: 2, code: "USD", name: "Dollar", decimal_places: 2 },
      ],
      types: [],
      accounts: [1, 2].map((id) => ({
        id, name: id === 1 ? "Wallet" : "Savings", account_type_id: 1, account_type_name: "Transactional",
        category: "transactional", status: "active", alias: null,
        currencies: [currency(1, "MXN"), currency(2, "USD")],
      })),
      categories: [
        { id: 1, name: "Salary", type: "income", status: "active" },
        { id: 2, name: "Food", type: "expense", status: "active" },
      ],
    }),
  };
});

const expense = {
  id: 7, account_id: 1, currency_id: 1, type: "expense", amount: "125.50", category_id: 2,
  transfer_id: null, adjustment_direction: null, is_opening_balance: false,
  transaction_date: "2026-11-10T18:00:00Z", description: "Groceries", notes: "Weekly shop",
  created_at: "2026-11-10T18:00:00Z", updated_at: "2026-11-10T18:00:00Z",
};
const transfer = {
  id: 3, source_account_id: 1, source_currency_id: 1, source_amount: "200.00",
  destination_account_id: 2, destination_currency_id: 2, destination_amount: "10.00", exchange_rate: "0.05",
  transfer_date: "2026-11-10T18:00:00Z", description: "Move to savings", notes: null,
};
const lost = () => new ApiError(0, { code: "network_error" });

function show(node: ReactNode) {
  return render(<SpendSenseProvider locale="es-MX" currency="MXN">{node}</SpendSenseProvider>);
}
const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));
async function fillExpense() {
  await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
  await userEvent.click(await screen.findByRole("option", { name: "Food" }));
  await userEvent.type(screen.getByLabelText(/Amount/), "80.25");
  await userEvent.type(screen.getByLabelText(/Description/), "Lunch");
}

afterEach(cleanup);
beforeEach(() => {
  for (const mock of [mocks.data, mocks.request, mocks.push, mocks.replace, mocks.refresh]) mock.mockReset();
  mocks.params = new URLSearchParams();
  sessionStorage.clear();
});

describe("transaction details", () => {
  it("shows the amount, category, account and notes", async () => {
    mocks.data.mockResolvedValue(expense);
    show(<TransactionDetail id="7" />);
    await screen.findByRole("heading", { name: "Transaction details" });
    expect(mocks.data.mock.calls).toEqual([["transactions/7"]]);
    expect(screen.getByText(/−.*125\.50/)).toBeInTheDocument();
    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText(/Wallet/)).toBeInTheDocument();
    expect(screen.getByText("Notes: Weekly shop")).toBeInTheDocument();
  });

  it("loads the whole transfer for one of its movements", async () => {
    mocks.data.mockImplementation(async (path: string) =>
      path === "transfers/3" ? transfer : { ...expense, type: "transfer_out", category_id: null, transfer_id: 3 });
    show(<TransactionDetail id="7" />);
    await screen.findByRole("heading", { name: "Transfer details" });
    expect(screen.getByText(/From Wallet/)).toHaveTextContent(/−.*200\.00/);
    expect(screen.getByText(/To Savings/)).toHaveTextContent(/\+.*10\.00/);
    expect(screen.getByText(/Exchange rate: 0\.05/)).toBeInTheDocument();
  });

  it("does not offer to edit or delete an opening balance", async () => {
    mocks.data.mockResolvedValue({ ...expense, is_opening_balance: true });
    show(<TransactionDetail id="7" />);
    expect(await screen.findByText(/Opening entries are preserved/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit|Delete/ })).not.toBeInTheDocument();
  });
});

describe("editing", () => {
  it("sends the changed transaction and returns to where the user came from", async () => {
    mocks.params = new URLSearchParams("returnTo=/accounts/1");
    mocks.data.mockResolvedValue(expense);
    const details = show(<TransactionDetail id="7" />);
    await screen.findByRole("heading", { name: "Transaction details" });
    await click("Edit transaction");
    // Editing has its own address, so that Back returns to the details. Here the test follows it.
    expect(mocks.push).toHaveBeenLastCalledWith("/transactions/7?returnTo=%2Faccounts%2F1&edit=1");
    details.unmount();
    mocks.params = new URLSearchParams("returnTo=/accounts/1&edit=1");
    show(<TransactionDetail id="7" />);
    const amount = await screen.findByLabelText(/Amount/);
    expect(amount).toHaveValue("125.50");
    await userEvent.clear(amount);
    await userEvent.type(amount, "99.90");
    await click("Save transaction");
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/accounts/1"));
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/transactions/7?returnTo=%2Faccounts%2F1");
    expect(mocks.data).toHaveBeenLastCalledWith("transactions/7", {
      method: "PATCH",
      headers: {},
      json: {
        account_id: 1, currency_id: 1, type: "expense", amount: "99.90", category_id: 2, adjustment_direction: null,
        transaction_date: "2026-11-10T18:00:00.000Z", description: "Groceries", notes: "Weekly shop",
      },
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("an edit address", () => {
  it("opens the transfer form, and Cancel returns to the details", async () => {
    mocks.params = new URLSearchParams("returnTo=/accounts/1&edit=1");
    mocks.data.mockImplementation(async (path: string) =>
      path === "transfers/3" ? transfer : { ...expense, type: "transfer_out", category_id: null, transfer_id: 3 });
    show(<TransactionDetail id="7" />);
    expect(await screen.findByRole("button", { name: "Review transfer" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/transactions/7?returnTo=%2Faccounts%2F1");
  });

  it("says so, and shows the details, when the transaction cannot be edited", async () => {
    mocks.params = new URLSearchParams("edit=1");
    mocks.data.mockResolvedValue({ ...expense, is_opening_balance: true });
    show(<TransactionDetail id="7" />);
    expect(await screen.findByText("An opening balance cannot be edited. These are its details.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Transaction details" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save transaction" })).not.toBeInTheDocument();
  });

  it("says nothing on the details page itself", async () => {
    mocks.data.mockResolvedValue({ ...expense, is_opening_balance: true });
    show(<TransactionDetail id="7" />);
    await screen.findByRole("heading", { name: "Transaction details" });
    expect(screen.queryByText(/cannot be edited/)).not.toBeInTheDocument();
  });
});

describe("the kind of a new transaction", () => {
  const chooseType = async (name: string) => {
    await userEvent.click(screen.getByRole("combobox", { name: "Transaction type" }));
    await userEvent.click(await screen.findByRole("option", { name }));
  };

  it("is in the address, stays above the transfer form, and brings back what was typed", async () => {
    mocks.params = new URLSearchParams("returnTo=/accounts/1");
    show(<TransactionForm />);
    await userEvent.type(screen.getByLabelText(/Amount/), "80.25");
    await chooseType("transfer");
    expect(mocks.replace).toHaveBeenLastCalledWith("/transactions/new?returnTo=%2Faccounts%2F1&type=transfer", { scroll: false });
    expect(await screen.findByRole("button", { name: "Review transfer" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Transaction type" })).toHaveTextContent("transfer");
    await chooseType("expense");
    expect(mocks.replace).toHaveBeenLastCalledWith("/transactions/new?returnTo=%2Faccounts%2F1&type=expense", { scroll: false });
    expect(screen.getByLabelText(/Amount/)).toHaveValue("80.25");
  });

  it("does not leave the address of an edit", async () => {
    show(<TransactionForm transaction={expense as never} />);
    await chooseType("income");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("returns from a transfer to an original whose outcome is unknown, and cannot send another", async () => {
    mocks.data.mockRejectedValueOnce(lost());
    const first = show(<TransactionForm />);
    await fillExpense();
    await click("Save transaction");
    await screen.findByRole("button", { name: "Retry original request" });
    expect(screen.getByRole("combobox", { name: "Transaction type" })).toHaveAttribute("aria-disabled", "true");
    first.unmount();
    mocks.params = new URLSearchParams("type=transfer");
    show(<TransactionForm />);
    await screen.findByRole("button", { name: "Review transfer" });
    await chooseType("expense");
    expect(await screen.findByRole("button", { name: "Retry original request" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Amount/)).toHaveValue("80.25");
    expect(screen.getByLabelText(/Amount/)).toBeDisabled();
    expect(mocks.data).toHaveBeenCalledTimes(1);
  });
});

describe("deleting", () => {
  async function openDialog() {
    show(<TransactionDetail id="7" />);
    await userEvent.click(await screen.findByRole("button", { name: /^Delete (transaction|transfer)$/ }));
    return within(await screen.findByRole("dialog"));
  }

  it("asks first, and deletes only after confirming", async () => {
    mocks.data.mockResolvedValue(expense);
    const dialog = await openDialog();
    expect(mocks.request).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/transactions"));
    expect(mocks.request.mock.calls).toEqual([["transactions/7", { method: "DELETE" }]]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("deletes both sides of a transfer together", async () => {
    mocks.data.mockImplementation(async (path: string) =>
      path === "transfers/3" ? transfer : { ...expense, type: "transfer_out", category_id: null, transfer_id: 3 });
    const dialog = await openDialog();
    expect(dialog.getByText(/Both sides are deleted together/)).toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.request.mock.calls).toEqual([["transfers/3", { method: "DELETE" }]]));
  });

  it("stays on the page and explains when the delete is rejected", async () => {
    mocks.data.mockResolvedValue(expense);
    mocks.request.mockRejectedValue(new ApiError(409, { message: "This change is not allowed." }));
    const dialog = await openDialog();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    expect(await dialog.findByText(/This change is not allowed/)).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});

describe("saving a new transaction", () => {
  it("sends one request when the button is pressed twice", async () => {
    mocks.data.mockImplementation(() => new Promise(() => {}));
    show(<TransactionForm />);
    await fillExpense();
    const form = screen.getByRole("button", { name: "Save transaction" }).closest("form")!;
    // Both arrive before React draws the disabled form, so only the lock can stop the second.
    act(() => {
      for (let i = 0; i < 2; i++) form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.data).toHaveBeenCalledTimes(1);
  });

  it("rejects an amount with too many decimals without sending it", async () => {
    show(<TransactionForm />);
    await fillExpense();
    await userEvent.type(screen.getByLabelText(/Amount/), "9");
    await click("Save transaction");
    expect((await screen.findAllByText(/at most 2 decimal places/)).length).toBeGreaterThan(0);
    expect(mocks.data).not.toHaveBeenCalled();
  });

  it.each([
    ["a lost response", lost()],
    ["a server error", new ApiError(503, { message: "Unavailable" })],
  ])("locks the form after %s and retries with the same key and values", async (_, failure) => {
    mocks.data.mockRejectedValueOnce(failure).mockResolvedValueOnce({ id: 8 });
    show(<TransactionForm />);
    await fillExpense();
    await click("Save transaction");
    const retry = await screen.findByRole("button", { name: "Retry original request" });
    expect(screen.getByLabelText(/Amount/)).toBeDisabled();
    await userEvent.click(retry);
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/transactions"));
    expect(mocks.data).toHaveBeenCalledTimes(2);
    const [first, second] = mocks.data.mock.calls;
    expect(first![1].headers["Idempotency-Key"]).toBeTruthy();
    expect(first![1].json).toMatchObject({ amount: "80.25", description: "Lunch", category_id: 2 });
    expect(second).toEqual(first);
  });

  it("lets the user correct a rejected transaction and sends it with a new key", async () => {
    mocks.data.mockRejectedValueOnce(new ApiError(422, { message: "Check the amount." })).mockResolvedValueOnce({ id: 8 });
    show(<TransactionForm />);
    await fillExpense();
    await click("Save transaction");
    expect((await screen.findAllByText(/Check the amount/)).length).toBeGreaterThan(0);
    const amount = screen.getByLabelText(/Amount/);
    expect(amount).toBeEnabled();
    await userEvent.clear(amount);
    await userEvent.type(amount, "70");
    await click("Save transaction");
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    const keys = mocks.data.mock.calls.map((call) => call[1].headers["Idempotency-Key"]);
    expect(keys[0]).not.toBe(keys[1]);
    expect(mocks.data.mock.calls[1]![1].json.amount).toBe("70");
  });
});

describe("a new transaction for a planned item", () => {
  const planned = (fields = {}, available: number[] = []) => new URLSearchParams(recordHref(
    { id: 5, name: "Rent", type: "expense", amount: "3000.5", currency_id: 2, category_id: 2, ...fields },
    available.map((account_id) => ({ account_id, role: "available" }))).split("?")[1]);

  it("starts filled in, sends the item with it, and returns to the budget", async () => {
    mocks.params = planned();
    mocks.data.mockResolvedValue({ id: 8 });
    show(<TransactionForm />);
    expect(screen.getByText(/linked to “Rent” in your budget/)).toBeInTheDocument();
    await click("Save transaction");
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/budgets"));
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject(
      { budget_item_id: 5, type: "expense", amount: "3000.5", currency_id: 2, category_id: 2, description: "Rent" });
  });

  it("starts with an account marked Available when one fits", () => {
    for (const [available, name] of [[[2], "Savings"], [[9], "Wallet"], [[], "Wallet"]] as const) {
      mocks.params = planned({}, [...available]);
      show(<TransactionForm />);
      expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent(name);
      cleanup();
    }
  });

  it("sends that a lower payment is the final one, also when it is retried", async () => {
    mocks.params = planned();
    mocks.data.mockRejectedValueOnce(lost()).mockResolvedValueOnce({ id: 8 });
    const first = show(<TransactionForm />);
    const box = () => screen.getByRole("checkbox", { name: "This is the final payment" });
    // All that is left needs no question.
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/^Amount/));
    await userEvent.type(screen.getByLabelText(/^Amount/), "2900");
    expect(box()).not.toBeChecked();
    await userEvent.click(box());
    await click("Save transaction");
    await screen.findByRole("button", { name: "Retry original request" });
    first.unmount();
    show(<TransactionForm />);
    expect(box()).toBeChecked();
    await click("Retry original request");
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject({ budget_item_id: 5, amount: "2900", final_payment: true });
    expect(mocks.data.mock.calls[1]).toEqual(mocks.data.mock.calls[0]);
  });

  it("keeps the final payment when the retried request is refused and corrected", async () => {
    mocks.params = planned();
    mocks.data.mockRejectedValueOnce(lost()).mockRejectedValueOnce(new ApiError(422, { code: "validation_error" })).mockResolvedValueOnce({ id: 8 });
    const first = show(<TransactionForm />);
    await userEvent.clear(screen.getByLabelText(/^Amount/));
    await userEvent.type(screen.getByLabelText(/^Amount/), "2900");
    await userEvent.click(screen.getByRole("checkbox", { name: "This is the final payment" }));
    await click("Save transaction");
    await screen.findByRole("button", { name: "Retry original request" });
    first.unmount();
    show(<TransactionForm />);
    await click("Retry original request");
    await click("Save transaction");
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(3));
    expect(mocks.data.mock.calls[2]![1].json).toMatchObject({ budget_item_id: 5, amount: "2900", final_payment: true });
  });

  it("keeps the type, and the currency when the account has it", async () => {
    mocks.params = planned();
    show(<TransactionForm />);
    await userEvent.click(screen.getByRole("combobox", { name: "Transaction type" }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["expense"]);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("combobox", { name: "Account" }));
    await userEvent.click(await screen.findByRole("option", { name: "Savings" }));
    expect(screen.getByRole("combobox", { name: "Currency" })).toHaveTextContent("USD");
  });

  it("retries a lost one for its own item, even when opened for another", async () => {
    mocks.params = planned();
    mocks.data.mockRejectedValueOnce(lost()).mockResolvedValueOnce({ id: 8 });
    const first = show(<TransactionForm />);
    await click("Save transaction");
    await screen.findByRole("button", { name: "Retry original request" });
    first.unmount();
    mocks.params = planned({ id: 6, name: "Food" });
    show(<TransactionForm />);
    expect(screen.queryByText(/“Food”/)).not.toBeInTheDocument();
    expect(screen.getByText(/linked to a planned item/)).toBeInTheDocument();
    await click("Retry original request");
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(mocks.data.mock.calls[1]).toEqual(mocks.data.mock.calls[0]);
  });

  it("asks for a category when the planned one is no longer active", async () => {
    mocks.params = planned({ category_id: 99 });
    show(<TransactionForm />);
    expect(screen.getByRole("combobox", { name: "Category" })).not.toHaveTextContent("Food");
  });

  it("sends no item otherwise", async () => {
    mocks.data.mockResolvedValue({ id: 8 });
    show(<TransactionForm />);
    await fillExpense();
    await click("Save transaction");
    await waitFor(() => expect(mocks.data).toHaveBeenCalled());
    expect(mocks.data.mock.calls[0]![1].json).not.toHaveProperty("budget_item_id");
  });
});

describe("a new transaction whose response was lost", () => {
  const sent = () => mocks.data.mock.calls.map((call) => ({ key: call[1].headers["Idempotency-Key"], json: call[1].json }));
  const retry = () => click("Retry original request");
  async function loseResponse() {
    mocks.data.mockRejectedValueOnce(lost());
    const view = show(<TransactionForm />);
    await fillExpense();
    await click("Save transaction");
    await screen.findByRole("button", { name: "Retry original request" });
    return view;
  }

  it.each([
    ["the session expired", new ApiError(401, { message: "Sign in again" })],
    ["access was refused", new ApiError(403, { code: "forbidden", message: "Forbidden" })],
    ["too many requests were sent", new ApiError(429, { message: "Slow down" })],
    ["another change got in the way", new ApiError(409, { code: "concurrent_change", message: "Retry the request" })],
    ["the key is in dispute", new ApiError(409, { code: "idempotency_conflict", message: "Conflict" })],
  ])("keeps the original when a retry fails because %s", async (_, failure) => {
    await loseResponse();
    mocks.data.mockRejectedValueOnce(failure).mockResolvedValueOnce({ id: 8 });
    await retry();
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText(/Amount/)).toBeDisabled();
    await retry();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/transactions"));
    expect(sent()[1]).toEqual(sent()[0]);
    expect(sent()[2]).toEqual(sent()[0]);
  });

  it("keeps the original through signing in again, and forgets it once saved", async () => {
    const before = await loseResponse();
    mocks.data.mockRejectedValueOnce(new ApiError(401, { message: "Sign in again" })).mockResolvedValueOnce({ id: 8 });
    await retry();
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    before.unmount();

    const after = show(<TransactionForm />);
    expect(screen.getByLabelText(/Amount/)).toHaveValue("80.25");
    expect(screen.getByLabelText(/Description/)).toHaveValue("Lunch");
    expect(screen.getByLabelText(/Amount/)).toBeDisabled();
    await retry();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/transactions"));
    expect(sent()[2]).toEqual(sent()[0]);
    after.unmount();

    show(<TransactionForm />);
    expect(screen.getByLabelText(/Amount/)).toHaveValue("");
    expect(screen.getByRole("button", { name: "Save transaction" })).toBeEnabled();
  });

  it("unlocks when the retry proves that nothing was saved", async () => {
    await loseResponse();
    mocks.data.mockRejectedValueOnce(new ApiError(409, { code: "account_closed", message: "This account is closed." }));
    await retry();
    expect((await screen.findAllByText(/This account is closed/)).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Amount/)).toBeEnabled();
    cleanup();
    show(<TransactionForm />);
    expect(screen.getByLabelText(/Amount/)).toHaveValue("");
  });

  it("does not get in the way of a transfer or of editing another transaction", async () => {
    (await loseResponse()).unmount();
    const edit = show(<TransactionForm transaction={expense as never} />);
    expect(screen.getByLabelText(/Amount/)).toHaveValue("125.50");
    expect(screen.getByRole("button", { name: "Save transaction" })).toBeEnabled();
    edit.unmount();
    mocks.params = new URLSearchParams("type=transfer");
    show(<TransactionForm />);
    expect(await screen.findByRole("button", { name: "Review transfer" })).toBeInTheDocument();
  });

  it("keeps the key when the page fails right after saving", async () => {
    mocks.data.mockResolvedValue({ id: 8 });
    mocks.push.mockImplementationOnce(() => { throw new Error("navigation failed"); });
    const before = show(<TransactionForm />);
    await fillExpense();
    await click("Save transaction");
    await screen.findByRole("button", { name: "Retry original request" });
    before.unmount();
    show(<TransactionForm />);
    await retry();
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(sent()[1]).toEqual(sent()[0]);
  });

  it("unlocks an edit when its retry is refused, since repeating an edit is harmless", async () => {
    mocks.data
      .mockRejectedValueOnce(lost())
      .mockRejectedValueOnce(new ApiError(409, { code: "concurrent_change", message: "Retry" }));
    show(<TransactionForm transaction={expense as never} />);
    await click("Save transaction");
    await userEvent.click(await screen.findByRole("button", { name: "Retry original request" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByLabelText(/Amount/)).toBeEnabled());
  });

  it("can still retry when the account is no longer available", async () => {
    const pending = { key: "original-key", payload: { ...expense, account_id: 99 } };
    sessionStorage.setItem("spendsense:operation:1:transaction:new", JSON.stringify(pending));
    mocks.data.mockResolvedValueOnce({ id: 8 });
    show(<TransactionForm />);
    await retry();
    await waitFor(() => expect(sent()).toEqual([{ key: "original-key", json: pending.payload }]));
  });

  it("does not offer a new transaction when the kept original cannot be read", () => {
    sessionStorage.setItem("spendsense:operation:1:transaction:new", "{}");
    show(<TransactionForm />);
    expect(screen.getByText(/Stored operation could not be read/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save transaction" })).not.toBeInTheDocument();
  });

  it("sends nothing when the browser cannot keep the original", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    try {
      show(<TransactionForm />);
      await fillExpense();
      await click("Save transaction");
      expect((await screen.findAllByText(/No request was sent/)).length).toBeGreaterThan(0);
      expect(mocks.data).not.toHaveBeenCalled();
    } finally { setItem.mockRestore(); }
  });
});
