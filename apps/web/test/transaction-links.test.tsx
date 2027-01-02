import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { TransactionPage } from "../app/(protected)/transactions/[id]/transaction-page";
import type { TransactionLinks } from "../features/budgets/api/models";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn(), request: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams(), usePathname: () => "/transactions/9",
}));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.request }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, cardsEnabled: false, categories: [], currencies: [{ id: 1, code: "MXN", decimal_places: 2 }], refresh: vi.fn(),
  accounts: [{ id: 1, name: "Wallet", category: "transactional", status: "active", currencies: [{ currency_id: 1, code: "MXN", decimal_places: 2 }] }],
}) }));

const transaction = {
  id: 9, account_id: 1, currency_id: 1, type: "expense", amount: "1000", category_id: 2, transfer_id: null, adjustment_direction: null,
  is_opening_balance: false, transaction_date: "2027-01-10T18:00:00Z", description: "Store", notes: null,
  created_at: "2027-01-10T18:00:00Z", updated_at: "2027-01-10T18:00:00Z",
};
const home = { id: 8, name: "Home", month: "2027-01", expected_date: "2027-01-15" };
const food = { id: 5, item_id: 7, item_name: "Food", item_removed: false, month: "2027-01", amount: "600" };
const lost = () => new ApiError(0, { code: "network_error" });
let links: TransactionLinks;
let shown: object;
const link = vi.fn();

beforeEach(() => {
  sessionStorage.clear();
  links = { unlinked_amount: "400", links: [food], linkable_items: [home, { ...home, id: 3, month: "2026-12", expected_date: "2026-12-05" }] };
  shown = transaction;
  link.mockReset().mockImplementation(async () => {
    links = { unlinked_amount: "0", links: [food, { ...food, id: 6, item_id: 8, item_name: "Home", amount: "400" }], linkable_items: [] };
    return { id: 6 };
  });
  mocks.request.mockReset().mockImplementation(async () => { links = { unlinked_amount: "1000", links: [], linkable_items: [] }; });
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { json: unknown; headers: Record<string, string> }) => {
    if (path === "transactions/9") return shown;
    if (path === "transactions/9/budget-links") return links;
    if (options) return link(path, options.json, options.headers["Idempotency-Key"]);
    throw new Error(path);
  });
});
afterEach(cleanup);

const show = () => render(<SpendSenseProvider locale="es-MX" currency="MXN"><TransactionPage id="9" /></SpendSenseProvider>);
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const linked = async () => within(await screen.findByRole("list", { name: "Linked planned items" }));

it("shows the items it pays for and what is not linked", async () => {
  links.links.push({ ...food, id: 4, item_name: "Old", month: "2026-12", item_removed: true });
  show();
  expect((await linked()).getByText("Food · enero de 2027")).toBeInTheDocument();
  expect((await linked()).getByText("Old · diciembre de 2026 (removed from the plan)")).toBeInTheDocument();
  expect(screen.getByText(/MXN.400\.00 not linked/)).toBeInTheDocument();
});

it("links what is left to one of the items the API offers", async () => {
  show();
  const choice = await screen.findByLabelText(/^Planned item/);
  expect(within(choice).getAllByRole("option").map((option) => option.textContent)).toEqual(["Choose an item", "Home · enero de 2027", "Home · diciembre de 2026"]);
  await userEvent.selectOptions(choice, "Home · enero de 2027");
  expect(screen.getByLabelText(/^Amount to link/)).toHaveValue("400");
  await press("Link to budget");
  await waitFor(async () => expect((await linked()).getByText(/^Home/)).toBeInTheDocument());
  expect(link.mock.calls).toEqual([["budget-items/8/links", { transaction_id: 9, amount: "400" }, expect.any(String)]]);
  // Nothing is left, so there is nothing more to offer.
  expect(screen.queryByLabelText(/^Planned item/)).not.toBeInTheDocument();
});

it("saves one link when the answer is lost and the page is loaded again", async () => {
  link.mockRejectedValueOnce(lost());
  const first = show();
  await userEvent.selectOptions(await screen.findByLabelText(/^Planned item/), "Home · diciembre de 2026");
  await press("Link to budget");
  expect(await screen.findByText(/may already be saved/)).toBeInTheDocument();
  first.unmount();
  // It was saved, so the item is no longer offered.
  links.linkable_items = [];
  show();
  expect(await screen.findByLabelText(/^Planned item/)).toHaveDisplayValue("Home · diciembre de 2026");
  // It shows what was sent, and that can no longer change.
  expect(screen.getByRole("checkbox", { name: "This is the final payment" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "This is the final payment" })).toBeDisabled();
  await press("Retry original request");
  await waitFor(async () => expect((await linked()).getByText(/^Home/)).toBeInTheDocument());
  expect(link.mock.calls[1]).toEqual(link.mock.calls[0]);
  expect(sessionStorage).toHaveLength(0);
});

it("can say that a payment is the final one", async () => {
  show();
  await userEvent.selectOptions(await screen.findByLabelText(/^Planned item/), "Home · enero de 2027");
  await userEvent.click(screen.getByRole("checkbox", { name: "This is the final payment" }));
  await press("Link to budget");
  await waitFor(() => expect(link).toHaveBeenCalled());
  expect(link.mock.calls[0]![1]).toEqual({ transaction_id: 9, amount: "400", final_payment: true });
});

it("explains a refusal", async () => {
  link.mockRejectedValueOnce(new ApiError(409, { code: "budget_link_too_large" }));
  show();
  await userEvent.selectOptions(await screen.findByLabelText(/^Planned item/), "Home · enero de 2027");
  await press("Link to budget");
  expect(await screen.findByText(/does not have that much left to link/)).toBeInTheDocument();
});

it("offers to load again when the values after a change could not be read", async () => {
  show();
  await userEvent.selectOptions(await screen.findByLabelText(/^Planned item/), "Home · enero de 2027");
  link.mockImplementationOnce(async () => {
    mocks.data.mockImplementationOnce(async () => { throw lost(); });
    links = { unlinked_amount: "0", links: [food], linkable_items: [] };
    return { id: 6 };
  });
  await press("Link to budget");
  await press("Try again");
  await waitFor(() => expect(screen.getByText(/MXN.0\.00 not linked/)).toBeInTheDocument());
  expect(screen.getByRole("button", { name: /^Unlink Food/ })).toBeEnabled();
});

it("asks before it removes a link", async () => {
  show();
  await press(/^Unlink Food \(enero de 2027, MXN.[\d.]+\)$/);
  await press("Keep it");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(mocks.request).not.toHaveBeenCalled();
  await press(/^Unlink Food \(enero de 2027, MXN.[\d.]+\)$/);
  const question = within(screen.getByRole("dialog", { name: "Unlink “Food · enero de 2027”?" }));
  expect(question.getByText(/MXN.600\.00 will no longer count/)).toBeInTheDocument();
  await userEvent.click(question.getByRole("button", { name: "Unlink" }));
  expect(await screen.findByText("Not linked to a planned item.")).toBeInTheDocument();
  expect(mocks.request.mock.calls).toEqual([["budget-links/5", { method: "DELETE" }]]);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Budget" })).toHaveFocus());
});

it.each([{ type: "adjustment" }, { is_opening_balance: true }])("is left out for %o, which cannot be linked", async (fields) => {
  shown = { ...transaction, ...fields };
  show();
  await screen.findByRole("heading", { name: "Transaction details" });
  expect(screen.queryByRole("heading", { name: "Budget" })).not.toBeInTheDocument();
});

it("says how to count more of it when the rest fits no other item", async () => {
  const rest = /No other planned item fits the rest/;
  links = { unlinked_amount: "400", links: [food], linkable_items: [] };
  show();
  expect(await screen.findByText(rest)).toHaveTextContent("To count more of it for an item above, unlink it and link it again with the new amount.");
  cleanup();
  // Nothing is left, another item fits, or it has no link yet: nothing to explain.
  for (const other of [
    { unlinked_amount: "0", links: [food], linkable_items: [] },
    { unlinked_amount: "400", links: [food], linkable_items: [home] },
    { unlinked_amount: "1000", links: [], linkable_items: [] },
  ]) {
    links = other;
    show();
    await screen.findByText(/not linked$/);
    expect(screen.queryByText(rest)).not.toBeInTheDocument();
    cleanup();
  }
});
