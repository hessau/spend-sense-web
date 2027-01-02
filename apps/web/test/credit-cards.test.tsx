import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import type { ReactNode } from "react";
import { CardOverviewView, InstallmentDetailView, StatementDetailView } from "../components/finance/credit-cards/views";
import { TransactionForm } from "../components/finance/transactions";
import { CardPurchaseForm } from "../components/finance/credit-cards/purchase";
import { useCardOperation, useLimitChange } from "../components/finance/credit-cards/operation";
import { CardGate, StatementScreen } from "../components/finance/credit-cards/screens";
import { summaryFixture, planFixture, scheduleFixture, statementFixture, fixturePage } from "../lib/credit-cards/fixtures";
import { billingDate } from "../lib/credit-cards/dates";
import { ApiError } from "../lib/api/client";
import { cardApi } from "../lib/credit-cards/api";
import { cardPurchaseHref, recordHref } from "../lib/planned-item";
import { operationStorageKey } from "../lib/financial-operations";
import { CardPaymentScreen } from "../components/finance/credit-cards/payment";
import { CardSetupForm } from "../components/finance/credit-cards/settings";
import { StatementActions } from "../components/finance/credit-cards/statement-actions";

const mocks = vi.hoisted(() => ({ data: vi.fn(), push: vi.fn(), enabled: true, params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => mocks.params,
  usePathname: () => "/accounts/10"
}));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.data }));
const account = {
  id: 10,
  account_type_id: 3,
  account_type_name: "Credit card",
  alias: null,
  name: "Everyday card",
  category: "credit",
  status: "active",
  currencies: [{
    currency_id: 1,
    code: "MXN",
    name: "Peso",
    decimal_places: 2,
    balance: "0.00",
    status: "active",
    is_primary: true
  }]
};
vi.mock("../components/finance/workspace", () => ({
  useFinance: () => ({
    userId: 7,
    cardsEnabled: mocks.enabled,
    currencies: [{ id: 1, code: "MXN", name: "Peso", decimal_places: 2 }],
    accounts: [account, { ...account, id: 4, category: "transactional", name: "Cash" }],
    categories: [{ id: 2, name: "Food", type: "expense", status: "active" }]
  })
}));
function show(node: ReactNode) {
  return render(<SpendSenseProvider locale="es-MX" currency="MXN">
    {node}
  </SpendSenseProvider>);
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.data.mockReset();
  sessionStorage.clear();
  mocks.enabled = true;
  mocks.params = new URLSearchParams();
});

describe("card presentation", () => {
  it("does not turn a missing summary into zero debt", () => {
    show(<CardOverviewView
      name="Card"
      status="active"
      summary={{ status: "unavailable", message: "Summary unavailable" }}
    />);
    expect(screen.getByRole("alert")).toHaveTextContent("Summary unavailable");
    expect(screen.queryByText(/0\.00/)).not.toBeInTheDocument();
  });
  it("shows older overdue obligations alongside the later bill and estimate", () => {
    show(<CardOverviewView
      name="Card"
      status="active"
      summary={{ status: "ready", value: summaryFixture }}
    />);
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Unpaid and overdue statements" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Estimated upcoming payment" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Period starting.*sep/i })).toHaveAttribute("href", "/accounts/10/statements/200");
  });
  it("keeps server statement totals when an item page is unavailable", () => {
    show(<StatementDetailView
      statement={statementFixture}
      items={{ status: "unavailable", message: "Items unavailable" }}
      payments={{ status: "ready", value: fixturePage([]) }}
      onItemsPage={vi.fn()}
      onPaymentsPage={vi.fn()}
    />);
    expect(screen.getByText(/3,800\.00/)).toBeInTheDocument();
    expect(screen.getByText(/1,800\.00/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Items unavailable");
  });
  it("does not label a fully billed plan paid off", () => {
    show(<InstallmentDetailView
      plan={{
        ...planFixture,
        status: "fully_billed",
        billed_count: 12,
        remaining_scheduled_amount: "0.00",
        next_installment: null
      }}
      schedule={{ status: "ready", value: fixturePage(scheduleFixture) }}
      onPage={vi.fn()}
    />);
    expect(screen.getByText("Fully billed")).toBeInTheDocument();
    expect(screen.queryByText(/paid off/i)).not.toBeInTheDocument();
  });
  it("gates card children without making candidate API requests", () => {
    mocks.enabled = false;
    show(<CardGate accountId="10">
      <p>Enabled card</p>
    </CardGate>);
    expect(screen.queryByText("Enabled card")).not.toBeInTheDocument();
    expect(mocks.data).not.toHaveBeenCalled();
  });
  it("blocks closing a mixed statement/item snapshot until both versions match", async () => {
    const draft = { ...statementFixture, status: "draft" as const, remaining_payment: null, payment_status: null,
      capabilities: { ...statementFixture.capabilities, close: { allowed: true } } };
    vi.spyOn(cardApi, "statement").mockResolvedValue(draft);
    const items = vi.spyOn(cardApi, "items").mockResolvedValue({ ...fixturePage([]), statement_id: draft.id, statement_version: 1 });
    vi.spyOn(cardApi, "payments").mockResolvedValue(fixturePage([]));
    show(<StatementScreen accountId="10" statementId="201" />);
    expect(await screen.findByText(/Statement contents must match/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review statement closure" })).not.toBeInTheDocument();
    items.mockResolvedValue({ ...fixturePage([]), statement_id: draft.id, statement_version: draft.version });
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await userEvent.click(await screen.findByRole("button", { name: "Review statement closure" }));
    mocks.data.mockResolvedValue({ id: draft.id });
    await userEvent.click(screen.getByRole("button", { name: "Close statement" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledWith("statements/201/close", expect.objectContaining({ json: { expected_version: draft.version } })));
  });
  it("formats billing calendar days without a browser timezone shift", () => {
    expect(billingDate("2026-11-20", "en-US")).toBe("Nov 20, 2026");
    expect(() => billingDate("2026-02-30")).toThrow();
    expect(() => billingDate("2026-11-20T00:00:00Z")).toThrow();
  });
});

function OperationHarness() {
  const operation = useCardOperation<Record<string, unknown>, unknown>({ scope: "test-payment", path: "statements/201/payments", onSuccess: mocks.push });
  return <>
    {operation.notice}
    <button
      disabled={!operation.ready || operation.locked}
      onClick={() => void operation.submit({ amount: "100.00", source_account_id: 4 })}
    >Submit payment</button>
  </>;
}
describe("recoverable financial operations", () => {
  it("replays the original payload and key after remount", async () => {
    mocks.data.mockRejectedValueOnce(new ApiError(0)).mockResolvedValueOnce({ id: 301 });
    const first = show(<OperationHarness />);
    await waitFor(() => expect(screen.getByText("Submit payment")).toBeEnabled());
    await userEvent.click(screen.getByText("Submit payment"));
    expect(await screen.findByText(/outcome is unknown/)).toBeInTheDocument();
    first.unmount();
    show(<OperationHarness />);
    await userEvent.click(await screen.findByRole("button", { name: "Retry original operation" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith({ id: 301 }));
    expect(mocks.data.mock.calls[0]).toEqual(mocks.data.mock.calls[1]);
    expect(sessionStorage.getItem(operationStorageKey(7, "test-payment"))).toBeNull();
  });
  it("sends no request if recovery storage fails", async () => {
    vi.spyOn(Object.getPrototypeOf(sessionStorage), "setItem").mockImplementation(() => {
      throw new Error("Full");
    });
    show(<OperationHarness />);
    await waitFor(() => expect(screen.getByText("Submit payment")).toBeEnabled());
    await userEvent.click(screen.getByText("Submit payment"));
    expect(await screen.findByText(/No request was sent/)).toBeInTheDocument();
    expect(mocks.data).not.toHaveBeenCalled();
  });
  it("retains an uncertain operation when a retry requires reauthentication", async () => {
    mocks.data.mockRejectedValueOnce(new ApiError(0)).mockRejectedValueOnce(new ApiError(401));
    show(<OperationHarness />);
    await waitFor(() => expect(screen.getByText("Submit payment")).toBeEnabled());
    await userEvent.click(screen.getByText("Submit payment"));
    await userEvent.click(await screen.findByRole("button", { name: "Retry original operation" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(sessionStorage.getItem(operationStorageKey(7, "test-payment"))).not.toBeNull();
    expect(mocks.data.mock.calls[0]).toEqual(mocks.data.mock.calls[1]);
  });
  it("prevents duplicate clicks while the response is pending", async () => {
    let resolve!: (value: unknown) => void;
    mocks.data.mockImplementation(() => new Promise((done) => {
      resolve = done;
    }));
    show(<OperationHarness />);
    await waitFor(() => expect(screen.getByText("Submit payment")).toBeEnabled());
    fireEvent.click(screen.getByText("Submit payment"));
    fireEvent.click(screen.getByText("Submit payment"));
    expect(mocks.data).toHaveBeenCalledTimes(1);
    resolve({ id: 301 });
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
  });
});

function purchase() {
  vi.spyOn(cardApi, "settings").mockResolvedValue({
    credit_limit: "20000.00",
    closing_day: 20,
    due_days_after_close: 20,
    due_rule: { type: "days_after_close", days: 20 },
    billing_timezone: "America/Mexico_City",
    version: 1
  });
  vi.spyOn(cardApi, "summary").mockResolvedValue(summaryFixture);
  const preview = vi.spyOn(cardApi, "purchasePreview").mockResolvedValue({
    credit_impact: {
      currency_code: "MXN",
      decimal_places: 2,
      credit_limit: "20000.00",
      current_balance: "-19500.00",
      projected_balance: "-20500.00",
      projected_available_credit: "0.00",
      projected_over_limit_amount: "500.00"
    },
    warnings: [{ code: "credit_limit_exceeded", blocking: false }],
    settings_version: 1,
    schedule: []
  });
  show(<CardPurchaseForm account={account} onAccount={vi.fn()} onType={vi.fn()} />);
  return preview;
}
async function fillPurchase() {
  await userEvent.type(screen.getByLabelText(/Full purchase amount/), "1000.00");
  await userEvent.type(screen.getByLabelText(/^Description/), "Groceries");
  await userEvent.selectOptions(screen.getByLabelText(/^Category/), "2");
  await waitFor(() => expect(screen.getByRole("button", { name: "Save purchase" })).toBeEnabled());
}
describe("card purchase warnings", () => {
  const planned = (fields: object) => new URLSearchParams(recordHref(
    { id: 5, name: "Laptop", type: "expense", amount: "900", currency_id: 1, category_id: 2, ...fields }).split("?")[1]);
  it("does not name another planned item while the original purchase is unresolved", async () => {
    mocks.params = planned({});
    mocks.data.mockRejectedValueOnce(new ApiError(0, { code: "network_error" }));
    purchase();
    await waitFor(() => expect(screen.getByRole("button", { name: "Save purchase" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    await userEvent.click(screen.getByRole("button", { name: "Record anyway" }));
    await screen.findByText(/Original purchase: Laptop/);
    cleanup();
    mocks.params = planned({ id: 6, name: "Chair" });
    purchase();
    await screen.findByText(/Original purchase: Laptop/);
    expect(screen.queryByText(/“Chair”/)).not.toBeInTheDocument();
    expect(screen.getByText(/linked to a planned item/)).toBeInTheDocument();
  });
  it("unlocks a lost purchase when its retry proves that nothing was saved", async () => {
    mocks.params = planned({});
    mocks.data.mockRejectedValueOnce(new ApiError(0, { code: "network_error" }))
      .mockRejectedValueOnce(new ApiError(401))
      .mockRejectedValueOnce(new ApiError(409, { code: "budget_month_not_current", message: "The month has ended." }));
    purchase();
    await waitFor(() => expect(screen.getByRole("button", { name: "Save purchase" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    await userEvent.click(screen.getByRole("button", { name: "Record anyway" }));
    const retry = () => screen.findByRole("button", { name: "Retry original operation" });
    await userEvent.click(await retry());
    // Signing in again says nothing about the original, so it is kept.
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(sessionStorage).toHaveLength(1);
    await userEvent.click(await retry());
    expect(await screen.findByText("The month has ended.")).toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
    expect(screen.queryByText(/Original purchase/)).not.toBeInTheDocument();
  });
  it.each([
    ["planned income", { type: "income" }, true],
    ["a planned expense when card pages are off", {}, false],
  ])("does not offer a card for %s", async (_, fields, enabled) => {
    mocks.enabled = enabled;
    mocks.params = planned(fields);
    show(<TransactionForm />);
    const accounts = screen.getByRole("combobox", { name: "Account" });
    expect(accounts).toHaveTextContent("Cash");
    await userEvent.click(accounts);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Cash"]);
  });
  it("starts filled in for a planned item, and sends the item with the purchase", async () => {
    mocks.params = new URLSearchParams(recordHref({ id: 5, name: "Laptop", type: "expense", amount: "900", currency_id: 1, category_id: 2 }).split("?")[1]);
    purchase();
    expect(screen.getByText(/linked to “Laptop” in your budget/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Full purchase amount/)).toHaveValue("900");
    expect(screen.getByLabelText("Transaction type")).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Save purchase" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    await userEvent.click(screen.getByRole("button", { name: "Record anyway" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalled());
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject({ budget_item_id: 5, amount: "900", category_id: 2, description: "Laptop" });
    expect(mocks.data.mock.calls[0]![1].json).not.toHaveProperty("final_payment");
  });

  it("can be the final payment of a planned item when it is lower than planned", async () => {
    mocks.params = planned({ amount: "900" });
    mocks.data.mockRejectedValueOnce(new ApiError(0, { code: "network_error" }));
    purchase();
    const box = () => screen.queryByRole("checkbox", { name: "This is the final payment" });
    const price = screen.getByLabelText(/Full purchase amount/);
    expect(box()).not.toBeInTheDocument();
    fireEvent.change(price, { target: { value: "850" } });
    expect(box()).not.toBeChecked();
    await userEvent.click(box()!);
    // Back at the whole plan there is nothing left to give up.
    fireEvent.change(price, { target: { value: "900" } });
    expect(box()).not.toBeInTheDocument();
    fireEvent.change(price, { target: { value: "850" } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Save purchase" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    await userEvent.click(screen.getByRole("button", { name: "Record anyway" }));
    expect(await screen.findByText(/Original purchase: .* · 850 MXN · Final payment\./)).toBeInTheDocument();
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject({ amount: "850", final_payment: true });
    await userEvent.click(await screen.findByRole("button", { name: "Retry original operation" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(mocks.data.mock.calls[1]![1].json).toEqual(mocks.data.mock.calls[0]![1].json);
  });

  it("starts filled in for a purchase planned in the budget", async () => {
    const asked = (installments: number) => new URLSearchParams(cardPurchaseHref(
      { account_id: 10, purchase_date: "2027-02-10", amount: "1200", installments }).split("?")[1]);
    mocks.params = asked(6);
    purchase();
    expect(screen.getByLabelText(/Full purchase amount/)).toHaveValue("1200");
    expect(screen.getByLabelText(/Purchase date/)).toHaveValue("2027-02-10T12:00");
    expect(screen.getByLabelText("Purchase financing")).toHaveValue("installments");
    expect(screen.getByLabelText(/Installment count/)).toHaveValue(6);
    // It is not linked to anything, because the card's bill already counts it.
    expect(screen.queryByText(/in your budget/)).not.toBeInTheDocument();
    cleanup();
    mocks.params = asked(1);
    purchase();
    expect(screen.getByLabelText("Purchase financing")).toHaveValue("regular");
  });

  it("sends the exact regular-preview contract without unsupported fields", async () => {
    const preview = purchase();
    await fillPurchase();
    expect(preview).toHaveBeenLastCalledWith(10, { currency_id: 1, amount: "1000.00" }, false);
  });
  it("sends transaction_date and a settings version for financed previews", async () => {
    const preview = purchase();
    await fillPurchase();
    await userEvent.selectOptions(screen.getByLabelText("Purchase financing"), "installments");
    await userEvent.type(screen.getByLabelText(/Installment count/), "3");
    await waitFor(() => expect(preview).toHaveBeenLastCalledWith(10, expect.objectContaining({ currency_id: 1, amount: "1000.00", installment_count: 3, transaction_date: expect.any(String), expected_settings_version: 1 }), true));
    const payload = preview.mock.calls.at(-1)![1];
    expect(payload).not.toHaveProperty("purchase_date");
    expect(payload).not.toHaveProperty("transaction_id");
    expect(payload).not.toHaveProperty("first_billing_date");
  });
  it("blocks unsupported installment counts", async () => {
    purchase();
    await fillPurchase();
    await userEvent.selectOptions(screen.getByLabelText("Purchase financing"), "installments");
    fireEvent.change(screen.getByLabelText(/Installment count/), { target: { value: "121" } });
    expect(screen.getByRole("button", { name: "Save purchase" })).toBeDisabled();
    expect(mocks.data).not.toHaveBeenCalled();
  });
  it("keeps inputs and disables saving when authoritative preview fails", async () => {
    const preview = purchase();
    preview.mockRejectedValue(new Error("Preview unavailable"));
    await userEvent.type(screen.getByLabelText(/Full purchase amount/), "1000.00");
    await userEvent.type(screen.getByLabelText(/^Description/), "Groceries");
    await userEvent.selectOptions(screen.getByLabelText(/^Category/), "2");
    expect(await screen.findByText("Preview unavailable")).toBeInTheDocument();
    expect(screen.getByLabelText(/Full purchase amount/)).toHaveValue("1000.00");
    expect(screen.getByRole("button", { name: "Save purchase" })).toBeDisabled();
    expect(mocks.data).not.toHaveBeenCalled();
  });
  it("keeps the draft and sends nothing on Go back; Record anyway submits normally once", async () => {
    mocks.data.mockResolvedValue({ id: 1 });
    purchase();
    await fillPurchase();
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/500\.00/);
    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByLabelText(/Full purchase amount/)).toHaveValue("1000.00");
    expect(mocks.data).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    await userEvent.click(screen.getByRole("button", { name: "Record anyway" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(1));
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject({ type: "expense", amount: "1000.00", account_id: 10 });
    expect(mocks.data.mock.calls[0]![1].json).not.toHaveProperty("override");
  });
  it.each(["absent limit", "exact limit"])("does not ask for over-limit acknowledgement at %s", async (scenario) => {
    const preview = purchase();
    preview.mockResolvedValue({
      credit_impact: {
        currency_code: "MXN",
        decimal_places: 2,
        credit_limit: scenario === "absent limit" ? null : "20000.00",
        current_balance: scenario === "absent limit" ? "0.00" : "-19000.00",
        projected_balance: scenario === "absent limit" ? "-1000.00" : "-20000.00",
        projected_available_credit: scenario === "absent limit" ? null : "0.00",
        projected_over_limit_amount: scenario === "absent limit" ? null : "0.00"
      },
      warnings: [],
      settings_version: 1,
      schedule: []
    });
    mocks.data.mockResolvedValue({ id: 1 });
    await fillPurchase();
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("ignores a late preview response for a changed draft", async () => {
    const preview = purchase();
    const latest = { credit_impact: { currency_code: "MXN", decimal_places: 2, credit_limit: "20000.00", current_balance: "-19500.00", projected_balance: "-21500.00", projected_available_credit: "0.00", projected_over_limit_amount: "1500.00" }, warnings: [{ code: "credit_limit_exceeded", blocking: false }], settings_version: 1, schedule: [] };
    let resolveOld!: (value: typeof latest) => void;
    preview.mockImplementationOnce(() => new Promise((done) => { resolveOld = done; })).mockResolvedValue(latest);
    await userEvent.type(screen.getByLabelText(/Full purchase amount/), "1000.00");
    await userEvent.type(screen.getByLabelText(/^Description/), "Groceries");
    await userEvent.selectOptions(screen.getByLabelText(/^Category/), "2");
    await waitFor(() => expect(preview).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText(/Full purchase amount/), { target: { value: "2000.00" } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Save purchase" })).toBeEnabled());
    resolveOld({ ...latest, credit_impact: { ...latest.credit_impact, projected_over_limit_amount: "999.00" } });
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/1,500\.00/);
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/999\.00/);
  });
  it("shows changed committed warnings without submitting a successful purchase again", async () => {
    const preview = purchase();
    const impact = { currency_code: "MXN", decimal_places: 2, credit_limit: "20000.00", current_balance: "-19000.00", projected_balance: "-20000.00", projected_available_credit: "0.00", projected_over_limit_amount: "0.00" };
    preview.mockResolvedValue({ credit_impact: impact, warnings: [], settings_version: 1, schedule: [] });
    mocks.data.mockResolvedValue({ id: 1, credit_impact: { ...impact, projected_balance: "-20700.00", projected_over_limit_amount: "700.00" }, warnings: [{ code: "credit_limit_exceeded", blocking: false }] });
    await fillPurchase();
    await userEvent.click(screen.getByRole("button", { name: "Save purchase" }));
    expect(await screen.findByText(/The committed purchase leaves/)).toHaveTextContent(/700\.00/);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.data).toHaveBeenCalledTimes(1);
  });
});

describe("statement payment operations", () => {
  it("uses the combined payment endpoint after authoritative review", async () => {
    vi.spyOn(cardApi, "statement").mockResolvedValue(statementFixture);
    vi.spyOn(cardApi, "paymentPreview").mockResolvedValue({
      currency_code: "MXN",
      decimal_places: 2,
      source_account_id: 4,
      destination_account_id: 10,
      source_balance_after: "1200.00",
      destination_balance_after: "-13200.00",
      allocation_amount: "1800.00",
      remaining_payment_after: "0.00",
      statement_version: 2
    });
    mocks.data.mockResolvedValue({ transfer_id: 301 });
    show(<CardPaymentScreen accountId="10" statementId="201" />);
    const review = await screen.findByRole("button", { name: "Review payment" });
    await waitFor(() => expect(review).toBeEnabled());
    await userEvent.click(review);
    expect(screen.getByText(/Source balance after payment/)).toHaveTextContent(/1,200\.00/);
    await userEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(1));
    expect(mocks.data.mock.calls[0]![0]).toBe("statements/201/payments");
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject({ source_account_id: 4, amount: "1800.00" });
  });
  it("does not record a payment when what is left changed after the review", async () => {
    vi.spyOn(cardApi, "statement").mockResolvedValue(statementFixture);
    const reviewed = {
      currency_code: "MXN",
      decimal_places: 2,
      source_account_id: 4,
      destination_account_id: 10,
      source_balance_after: "1200.00",
      destination_balance_after: "-13200.00",
      allocation_amount: "1800.00",
      remaining_payment_after: "0.00",
      statement_version: 2
    };
    // Another tab pays part of the bill between the review and the confirmation.
    const afterTheOtherTab = { ...reviewed, remaining_payment_after: "900.00", statement_version: 3 };
    let current = reviewed;
    vi.spyOn(cardApi, "paymentPreview").mockImplementation(async () => current);
    mocks.data.mockResolvedValue({ transfer_id: 301 });
    show(<CardPaymentScreen accountId="10" statementId="201" />);
    const review = await screen.findByRole("button", { name: "Review payment" });
    await waitFor(() => expect(review).toBeEnabled());
    await userEvent.click(review);
    current = afterTheOtherTab;
    await userEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    expect(await screen.findByText(/changed after you reviewed this payment/)).toBeInTheDocument();
    expect(mocks.data).not.toHaveBeenCalled();
    // It goes back to the review, with the current figures, so it can be confirmed deliberately.
    expect(await screen.findByRole("button", { name: "Review payment" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm payment" })).not.toBeInTheDocument();
  });
  it.each([
    ["above what is left", "1800.00", "1800.01", true],
    ["what is left", "1800.00", "1800.00", false],
    ["below what is left", "1800.00", "500", false],
    ["anything when nothing is left", "0", "10", true],
    ["not an amount", "1800.00", "abc", false],
  ])("hints beside the amount, and never blocks the review, for %s", async (_, left, typed, hinted) => {
    vi.spyOn(cardApi, "statement").mockResolvedValue({ ...statementFixture, remaining_payment: left });
    vi.spyOn(cardApi, "paymentPreview").mockResolvedValue({
      currency_code: "MXN", decimal_places: 2, source_account_id: 4, destination_account_id: 10, source_balance_after: "1200.00",
      destination_balance_after: "-13200.00", allocation_amount: "1800.00", remaining_payment_after: "0.00", statement_version: 2,
    });
    show(<CardPaymentScreen accountId="10" statementId="201" />);
    const amount = await screen.findByLabelText(/Payment amount/);
    await waitFor(() => expect(amount).toBeEnabled());
    await userEvent.clear(amount);
    await userEvent.type(amount, typed);
    const hint = screen.queryByText(/This looks like more than is left to pay on this statement/);
    if (hinted) expect(hint).toHaveTextContent(`(${left} MXN)`);
    else expect(hint).not.toBeInTheDocument();
    expect(amount).toHaveAttribute("aria-invalid", "false");
    // The API decides: whatever is a valid amount can be sent for review.
    if (typed !== "abc") await waitFor(() => expect(screen.getByRole("button", { name: "Review payment" })).toBeEnabled());
  });
  it("allocates an existing payment without calling a transfer operation", async () => {
    vi.spyOn(cardApi, "eligiblePayments").mockResolvedValue(fixturePage([{
      transfer_id: 301,
      transaction_id: 401,
      transfer_date: "2026-11-25T12:00:00Z",
      description: "Earlier payment",
      unallocated_amount: "1000.00"
    }]));
    mocks.data.mockResolvedValue({ id: 1 });
    show(<StatementActions statement={statementFixture} />);
    await userEvent.click(screen.getByRole("button", { name: "Allocate existing payment" }));
    await userEvent.selectOptions(await screen.findByLabelText("Existing payment"), "301");
    await userEvent.type(screen.getByLabelText(/Amount to allocate/), "500.00");
    await userEvent.click(screen.getByRole("button", { name: "Review allocation" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm allocation" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(1));
    expect(mocks.data.mock.calls[0]![0]).toBe("statements/201/payment-allocations");
    expect(mocks.data.mock.calls[0]![1].json).toEqual({ transfer_id: 301, amount: "500.00" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Allocate existing payment" }));
    await userEvent.selectOptions(await screen.findByLabelText("Existing payment"), "301");
    await userEvent.type(screen.getByLabelText(/Amount to allocate/), "500.00");
    await userEvent.click(screen.getByRole("button", { name: "Review allocation" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm allocation" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(mocks.data.mock.calls[1]![0]).toBe("statements/201/payment-allocations");
    expect(mocks.data.mock.calls[1]![1].headers["Idempotency-Key"]).not.toBe(mocks.data.mock.calls[0]![1].headers["Idempotency-Key"]);
  });
  it("rejects a statement returned through an unrelated card URL", async () => {
    mocks.data.mockResolvedValue(statementFixture);
    await expect(cardApi.statement(999, 201)).rejects.toThrow(/unavailable for this account/);
  });
});

function LimitHarness({ value = "1000.00" }: { value?: string | null }) {
  const operation = useLimitChange(10, mocks.push);
  return <>{operation.notice}<button disabled={!operation.ready || operation.locked} onClick={() => void operation.submit({ credit_limit: value, expected_version: 1 })}>Save test limit</button></>;
}
describe("version-aware limit recovery", () => {
  const key = operationStorageKey(7, "card-settings:10");
  const retained = () => sessionStorage.setItem(key, JSON.stringify({ key: "original-limit", payload: { credit_limit: "1000.00", expected_version: 1 } }));
  it("reconciles a committed but lost PATCH by reading instead of replaying", async () => {
    retained();
    mocks.data.mockResolvedValue({ credit_limit: "1000", version: 2 });
    show(<LimitHarness />);
    await userEvent.click(await screen.findByRole("button", { name: "Check current limit" }));
    expect(await screen.findByText(/current credit limit matches/)).toBeInTheDocument();
    expect(mocks.data).toHaveBeenCalledWith("accounts/10/credit-card-settings");
    expect(mocks.data).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(key)).toBeNull();
  });
  it("requires a read and explicit review before resubmitting an unchanged version", async () => {
    retained();
    mocks.data.mockResolvedValueOnce({ credit_limit: "2000", version: 1 }).mockResolvedValueOnce({ credit_limit: "1000", version: 2 });
    show(<LimitHarness />);
    expect(screen.queryByText("Resubmit reviewed limit change")).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Check current limit" }));
    await userEvent.click(await screen.findByRole("button", { name: "Resubmit reviewed limit change" }));
    await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(2));
    expect(mocks.data.mock.calls[1]![1]).toEqual({ method: "PATCH", json: { credit_limit: "1000.00", expected_version: 1 } });
  });
  it("never overwrites a concurrent version and keeps recovery after read failures", async () => {
    retained();
    mocks.data.mockRejectedValueOnce(new Error("Temporary failure")).mockResolvedValueOnce({ credit_limit: "3000", version: 3 });
    show(<LimitHarness />);
    await userEvent.click(await screen.findByRole("button", { name: "Check current limit" }));
    expect(await screen.findByText("Temporary failure")).toBeInTheDocument();
    expect(sessionStorage.getItem(key)).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Check current limit" }));
    expect(await screen.findByText(/version 3/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resubmit reviewed limit change" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Keep current settings" }));
    await waitFor(() => expect(sessionStorage.getItem(key)).toBeNull());
    expect(mocks.data).toHaveBeenCalledTimes(2);
  });
  it("sends no PATCH if recovery storage fails", async () => {
    show(<LimitHarness />);
    await waitFor(() => expect(screen.getByText("Save test limit")).toBeEnabled());
    vi.spyOn(Object.getPrototypeOf(sessionStorage), "setItem").mockImplementation(() => { throw new Error("Blocked"); });
    await userEvent.click(screen.getByText("Save test limit"));
    expect(await screen.findByText(/No request was sent/)).toBeInTheDocument();
    expect(mocks.data).not.toHaveBeenCalled();
  });
  it("retains the original after a version conflict on an already uncertain resubmission", async () => {
    retained();
    mocks.data.mockResolvedValueOnce({ credit_limit: "2000", version: 1 }).mockRejectedValueOnce(new ApiError(409, { code: "settings_version_conflict", message: "Settings changed" }));
    show(<LimitHarness />);
    await userEvent.click(await screen.findByRole("button", { name: "Check current limit" }));
    await userEvent.click(await screen.findByRole("button", { name: "Resubmit reviewed limit change" }));
    expect(await screen.findByText("Settings changed")).toBeInTheDocument();
    expect(sessionStorage.getItem(key)).not.toBeNull();
    expect(screen.getByRole("button", { name: "Check current limit" })).toBeEnabled();
  });
  it.each([null, "1000.00"])("accepts clearing or a no-op limit without inventing a new version: %s", async (value) => {
    mocks.data.mockResolvedValue({ credit_limit: value, version: 1 });
    show(<LimitHarness value={value} />);
    await waitFor(() => expect(screen.getByText("Save test limit")).toBeEnabled());
    await userEvent.click(screen.getByText("Save test limit"));
    expect(await screen.findByText(/current credit limit matches/)).toBeInTheDocument();
    expect(mocks.data.mock.calls[0]![1]).toEqual({ method: "PATCH", json: { credit_limit: value, expected_version: 1 } });
  });
  it("retains an uncertain PATCH after network failure and does not offer blind replay", async () => {
    mocks.data.mockRejectedValue(new ApiError(0));
    show(<LimitHarness />);
    await waitFor(() => expect(screen.getByText("Save test limit")).toBeEnabled());
    await userEvent.click(screen.getByText("Save test limit"));
    expect(await screen.findByText(/limit change needs reconciliation/)).toBeInTheDocument();
    expect(sessionStorage.getItem(key)).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Retry original operation" })).not.toBeInTheDocument();
  });
});


it("uses the shared timezone selector when adding another credit card", async () => {
  const choices = [
    { id: "America/Mexico_City", name: "Mexico City", country_code: "MX" },
    { id: "America/New_York", name: "New York", country_code: "US" },
  ];
  mocks.data.mockImplementation(async (path: string, options?: { json: { closing_date: string; due_rule: unknown } }) => path === "timezones" ? choices
    : path === "billing-schedule-preview" ? { closing_day: 20, due_rule: options!.json.due_rule, cycles: [{ closing_date: options!.json.closing_date, due_date: "2026-12-05" }] }
    : { id: 11 });
  show(<CardSetupForm type={{ id: 3, name: "Credit card", category: "credit" }} onBack={vi.fn()} />);
  await userEvent.type(screen.getByRole("textbox", { name: /Card name/ }), "Second card");
  await userEvent.selectOptions(await screen.findByRole("combobox", { name: /Billing timezone/ }), "America/New_York");
  await userEvent.click(screen.getByRole("button", { name: "Choose statement closing date" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Month" }), "10");
  await userEvent.click(screen.getByRole("gridcell", { name: /^20 / }));
  fireEvent.change(screen.getByRole("spinbutton", { name: "Days after closing" }), { target: { value: "15" } });
  await userEvent.click(screen.getByRole("button", { name: "Save card" }));
  expect(await screen.findByText(/payment dates are still loading/)).toBeInTheDocument();
  expect(mocks.data).not.toHaveBeenCalledWith("accounts", expect.anything());
  expect(await screen.findByText(/Payment due: 15 calendar days after closing/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save card" }));
  await waitFor(() => expect(mocks.data).toHaveBeenCalledWith("accounts", expect.objectContaining({
    json: expect.objectContaining({ credit_card_settings: expect.objectContaining({ billing_timezone: "America/New_York", closing_day: 20, due_rule: { type: "days_after_close", days: 15 } }) }),
  })));
  expect(mocks.push).toHaveBeenCalledWith("/accounts/11");
});
