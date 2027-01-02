import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { AccountDetail, AccountForm } from "../components/finance/accounts";
import { ProfileForm, Workspace } from "../components/finance/workspace";
import {
  TransactionForm,
  TransactionsScreen,
} from "../components/finance/transactions";
import { TransferForm } from "../components/finance/transfers";
import { ApiError } from "../lib/api/client";
import type { ReactNode } from "react";
const mocks = vi.hoisted(() => ({
  data: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mocks.push,
    replace: mocks.replace,
    refresh: mocks.refresh,
    userId: 1,
  }),
  useSearchParams: () => mocks.params,
  usePathname: () => "/onboarding",
}));
vi.mock("../lib/api/browser", () => ({
  data: mocks.data,
  request: mocks.data,
}));
vi.mock("../components/finance/workspace", async (original) => {
  const actual =
    await original<typeof import("../components/finance/workspace")>();
  return {
    ...actual,
    useFinance: () => ({
      refresh: mocks.refresh,
      userId: 1,
      currencies: [
        { id: 1, code: "MXN", name: "Peso", decimal_places: 2 },
        { id: 2, code: "USD", name: "Dollar", decimal_places: 2 },
      ],
      types: [{ id: 1, name: "Transactional", category: "transactional" }],
      accounts: [1, 2].map((id) => ({
        id,
        name: id === 1 ? "Wallet" : "Savings",
        account_type_id: 1,
        account_type_name: "Transactional",
        category: "transactional",
        status: "active",
        alias: null,
        currencies: [
          {
            currency_id: 1,
            code: "MXN",
            decimal_places: 2,
            status: "active",
            is_primary: true,
            balance: "0",
          },
          {
            currency_id: 2,
            code: "USD",
            decimal_places: 2,
            status: "active",
            is_primary: false,
            balance: "0",
          },
        ],
      })),
      categories: [
        { id: 1, name: "Salary", type: "income", status: "active" },
        { id: 2, name: "Food", type: "expense", status: "active" },
        { id: 3, name: "Old", type: "expense", status: "inactive" },
      ],
    }),
  };
});
function show(node: ReactNode) {
  return render(
    <SpendSenseProvider locale="es-MX" currency="MXN">
      {node}
    </SpendSenseProvider>,
  );
}
async function choose(label: string, value: string) {
  await userEvent.click(screen.getByRole("combobox", { name: label }));
  await userEvent.click(await screen.findByRole("option", { name: value }));
}
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.params = new URLSearchParams();
});
describe("profile completion", () => {
  it("keeps provider fields read-only and submits missing fields only", async () => {
    mocks.data.mockResolvedValue({});
    show(
      <ProfileForm
        profile={{
          state: "needs_profile",
          missing_fields: ["last_name"],
          user: {
            id: 1,
            email: "user@example.test",
            username: "user",
            first_name: "Ana",
            last_name: null,
          },
        }}
      />,
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/First name/)).toHaveAttribute("readonly");
    await userEvent.type(screen.getByLabelText(/Last name/), "Smith");
    await userEvent.click(
      screen.getByRole("button", { name: "Complete profile" }),
    );
    await waitFor(() =>
      expect(mocks.data).toHaveBeenCalledWith(
        "me/profile",
        expect.objectContaining({ json: { last_name: "Smith" } }),
      ),
    );
  });
  it("preserves the form after username conflicts", async () => {
    mocks.data.mockRejectedValue(
      new ApiError(409, { message: "Username is taken." }),
    );
    show(
      <ProfileForm
        profile={{
          state: "needs_profile",
          missing_fields: ["username"],
          user: {
            id: 1,
            email: "user@example.test",
            username: null,
            first_name: "Ana",
            last_name: "Smith",
          },
        }}
      />,
    );
    await userEvent.type(screen.getByLabelText(/Username/), "taken");
    await userEvent.click(
      screen.getByRole("button", { name: "Complete profile" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Username is taken.",
    );
    expect(screen.getByLabelText(/Username/)).toHaveValue("taken");
  });
});
describe("account creation", () => {
  it("sends exact balances and a primary without owner identifiers", async () => {
    mocks.data.mockResolvedValue({ id: 4 });
    show(<AccountForm />);
    await userEvent.type(screen.getByLabelText(/Account name/), "Cash");
    // No currency is chosen for the person.
    await userEvent.click(screen.getByRole("checkbox", { name: /MXN/ }));
    fireEvent.change(screen.getByLabelText(/MXN opening balance/), {
      target: { value: "-125.50" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Save account" }));
    await waitFor(() =>
      expect(mocks.data).toHaveBeenCalledWith("accounts", {
        method: "POST",
        json: {
          name: "Cash",
          alias: null,
          account_type_id: 1,
          currencies: [
            { currency_id: 1, is_primary: true, opening_balance: "-125.50" },
          ],
        },
      }),
    );
  });
});
describe("account creation without a currency", () => {
  it("says what is missing instead of doing nothing", async () => {
    show(<AccountForm />);
    await userEvent.type(screen.getByLabelText(/Account name/), "Cash");
    await userEvent.click(screen.getByRole("button", { name: "Save account" }));
    expect(
      await screen.findByText("Choose at least one currency and one primary currency."),
    ).toBeInTheDocument();
    expect(mocks.data).not.toHaveBeenCalled();
  });
});
describe("transaction dynamic fields", () => {
  it("shows direction and removes category for adjustments", async () => {
    show(<TransactionForm />);
    await choose("Transaction type", "adjustment");
    expect(
      screen.queryByRole("combobox", { name: "Category" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Adjustment direction" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Explanation for correction/)).toBeRequired();
  });
  it("only offers active compatible categories", async () => {
    show(<TransactionForm />);
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    expect(
      await screen.findByRole("option", { name: "Food" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Salary" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Old" }),
    ).not.toBeInTheDocument();
  });
});
describe("transfer recovery", () => {
  it("submits once while a transfer response is pending", async () => {
    let finish!: (value: unknown) => void;
    mocks.data.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    show(<TransferForm />);
    await userEvent.type(await screen.findByLabelText(/Source amount/), "10");
    await userEvent.click(
      screen.getByRole("button", { name: "Review transfer" }),
    );
    const confirm = screen.getByRole("button", { name: "Confirm transfer" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(mocks.data).toHaveBeenCalledTimes(1);
    finish({ id: 1 });
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/transactions"),
    );
  });

  it("reuses the key and payload after a lost response", async () => {
    mocks.data
      .mockRejectedValueOnce(new ApiError(0, { code: "network_error" }))
      .mockResolvedValueOnce({ id: 1 });
    const firstMount = show(<TransferForm />);
    await screen.findByLabelText(/Source amount/);
    await userEvent.type(screen.getByLabelText(/Source amount/), "100.00");
    await userEvent.click(
      screen.getByRole("button", { name: "Review transfer" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirm transfer" }),
    );
    expect(await screen.findByText(/outcome is unknown/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Source amount/)).toBeDisabled();
    firstMount.unmount();
    show(<TransferForm />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Retry original transfer" }),
    );
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(mocks.data.mock.calls[0]).toEqual(mocks.data.mock.calls[1]);
  });
  it("prevents identical pairs but permits same-account currency exchange", async () => {
    show(<TransferForm />);
    await screen.findByLabelText(/Source amount/);
    await choose("Destination account", "Wallet");
    expect(
      screen.getByRole("button", { name: "Review transfer" }),
    ).toBeDisabled();
    await choose("Destination currency", "USD");
    expect(
      screen.getByRole("button", { name: "Review transfer" }),
    ).toBeEnabled();
    expect(screen.getByLabelText(/Exchange rate/)).toBeRequired();
  });
});

describe("gated loading and history", () => {
  it("loads no reference data before profile completion", async () => {
    mocks.data.mockResolvedValue({
      state: "needs_profile",
      missing_fields: ["username", "first_name", "last_name"],
      user: {
        id: 1,
        email: "u@example.test",
        username: null,
        first_name: null,
        last_name: null,
      },
    });
    show(
      <Workspace>
        <p>Financial content</p>
      </Workspace>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(
      await screen.findByRole("heading", { name: /set up your profile/ }),
    ).toBeInTheDocument();
    expect(mocks.data.mock.calls.map((call) => call[0])).toEqual([
      "me/profile",
    ]);
    expect(screen.queryByText("Financial content")).not.toBeInTheDocument();
  });
  it("shows provider-email errors without creating a local profile form", async () => {
    mocks.data.mockRejectedValue(
      new ApiError(403, {
        code: "provider_email_required",
        message: "The sign-in provider did not supply a valid email.",
      }),
    );
    show(
      <Workspace>
        <p>Financial content</p>
      </Workspace>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "did not supply a valid email",
    );
    expect(
      screen.queryByRole("button", { name: "Complete profile" }),
    ).not.toBeInTheDocument();
  });
  it("adds a transaction from a filtered list with the way back to those filters", async () => {
    mocks.params = new URLSearchParams("account_id=1&type=expense");
    mocks.data.mockResolvedValue({ data: [], pagination: { limit: 20, offset: 0, has_more: false } });
    show(<TransactionsScreen />);
    const add = await screen.findByRole("link", { name: "Add transaction" });
    const address = new URL(add.getAttribute("href")!, "http://app");
    expect(address.pathname).toBe("/transactions/new");
    expect(address.searchParams.get("returnTo")).toBe("/transactions?account_id=1&type=expense");
  });
  it("combines history filters and pagination using API parameter names", async () => {
    mocks.params = new URLSearchParams(
      "account_id=1&currency_id=2&type=expense&category_id=2&from=2026-11-01&offset=20",
    );
    mocks.data.mockResolvedValue({
      data: [],
      pagination: { limit: 20, offset: 20, has_more: true },
    });
    show(<TransactionsScreen />);
    await screen.findByText("Page 2");
    const query = new URLSearchParams(
      mocks.data.mock.calls[0]![0].split("?")[1],
    );
    for (const [key, value] of Object.entries({
      account_id: "1",
      currency_id: "2",
      type: "expense",
      category_id: "2",
      offset: "20",
      limit: "20",
      sort: "date_desc",
    }))
      expect(query.get(key)).toBe(value);
    expect(query.get("from")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mocks.replace).toHaveBeenCalledWith(
      expect.stringContaining("offset=40"),
    );
  });
  it("protects the final primary currency and retains its historical balance", async () => {
    mocks.data.mockResolvedValueOnce({
      id: 1,
      name: "Wallet",
      status: "active",
      account_type_id: 1,
      account_type_name: "Transactional",
      category: "transactional",
      alias: null,
      currencies: [
        {
          currency_id: 1,
          code: "MXN",
          name: "Peso",
          decimal_places: 2,
          status: "active",
          is_primary: true,
          balance: "-20.00",
        },
      ],
    });
    mocks.data.mockResolvedValue({
      data: [],
      pagination: { limit: 5, offset: 0, has_more: false },
    });
    show(<AccountDetail id="1" />);
    await screen.findByRole("heading", { name: "Wallet" });
    expect(
      screen.getByRole("button", { name: "Deactivate currency" }),
    ).toBeDisabled();
    expect(screen.getByText(/-MXN/)).toBeInTheDocument();
  });
});

describe("a transfer whose response was lost", () => {
  const storageKey = "spendsense:transfer:1:new";
  beforeEach(() => {
    // Clearing keeps unused one-time answers, which would leak into the next test.
    mocks.data.mockReset();
    mocks.push.mockReset();
  });
  const lost = () => new ApiError(0, { message: "lost" });
  const sent = () =>
    mocks.data.mock.calls.map((call) => ({
      key: call[1].headers["Idempotency-Key"],
      json: call[1].json,
    }));
  const click = async (name: string) =>
    userEvent.click(await screen.findByRole("button", { name }));
  async function confirmTransfer() {
    const view = show(<TransferForm />);
    await userEvent.type(await screen.findByLabelText(/Source amount/), "20");
    await click("Review transfer");
    await click("Confirm transfer");
    return view;
  }

  it.each([
    ["the session expired", new ApiError(401, { message: "Sign in again" })],
    ["access was refused", new ApiError(403, { code: "forbidden", message: "Forbidden" })],
    ["too many requests were sent", new ApiError(429, { message: "Slow down" })],
    ["another change got in the way", new ApiError(409, { code: "concurrent_change", message: "Retry" })],
    ["the key is in dispute", new ApiError(409, { code: "idempotency_conflict", message: "Conflict" })],
  ])("keeps the original when a retry fails because %s", async (_, failure) => {
    mocks.data
      .mockRejectedValueOnce(lost())
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({ id: 8 });
    const before = await confirmTransfer();
    await click("Retry original transfer");
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    before.unmount();

    show(<TransferForm />);
    await click("Retry original transfer");
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
    expect(sent()[1]).toEqual(sent()[0]);
    expect(sent()[2]).toEqual(sent()[0]);
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });

  it("unlocks when the retry proves that nothing was saved", async () => {
    mocks.data
      .mockRejectedValueOnce(lost())
      .mockRejectedValueOnce(
        new ApiError(409, { code: "account_closed", message: "This account is closed." }),
      );
    await confirmTransfer();
    await click("Retry original transfer");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Change details" })).toBeEnabled(),
    );
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });

  it("forgets a first attempt that was clearly refused", async () => {
    mocks.data.mockRejectedValueOnce(new ApiError(401, { message: "Sign in again" }));
    await confirmTransfer();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Change details" })).toBeEnabled(),
    );
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });

  it("keeps the key when the page fails right after saving", async () => {
    mocks.data.mockResolvedValue({ id: 8 });
    mocks.push.mockImplementationOnce(() => {
      throw new Error("navigation failed");
    });
    const before = await confirmTransfer();
    await screen.findByRole("button", { name: "Retry original transfer" });
    before.unmount();
    show(<TransferForm />);
    await click("Retry original transfer");
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(sent()[1]).toEqual(sent()[0]);
  });

  it("unlocks an edit when its retry is refused, since repeating an edit is harmless", async () => {
    const transfer = {
      id: 5,
      source_account_id: 1,
      source_currency_id: 1,
      source_amount: "20",
      destination_account_id: 2,
      destination_currency_id: 1,
      destination_amount: "20",
      exchange_rate: "1",
      transfer_date: "2026-11-12T16:00:00Z",
      description: null,
      notes: null,
    };
    mocks.data
      .mockRejectedValueOnce(lost())
      .mockRejectedValueOnce(new ApiError(409, { code: "concurrent_change", message: "Retry" }));
    show(<TransferForm transfer={transfer as never} />);
    await click("Review transfer");
    await click("Confirm transfer");
    await click("Retry original transfer");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Change details" })).toBeEnabled(),
    );
    expect(mocks.data).toHaveBeenLastCalledWith("transfers/5", expect.objectContaining({ method: "PATCH" }));
    expect(sessionStorage.getItem("spendsense:transfer:1:5")).toBeNull();
  });

  it("sends nothing when the browser cannot keep the original", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    try {
      await confirmTransfer();
      expect((await screen.findAllByText(/No request was sent/)).length).toBeGreaterThan(0);
      expect(mocks.data).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Change details" })).toBeEnabled();
    } finally {
      setItem.mockRestore();
    }
  });

  it("does not offer a new transfer when the kept original cannot be read", async () => {
    sessionStorage.setItem(storageKey, "{}");
    show(<TransferForm />);
    expect(await screen.findByText(/Stored operation could not be read/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Source amount/)).not.toBeInTheDocument();
  });
});
