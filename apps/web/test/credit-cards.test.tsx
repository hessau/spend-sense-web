import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import type { ReactNode } from "react";
import { CardOverviewView, InstallmentDetailView, StatementDetailView } from "../components/finance/credit-cards/views";
import { CardPurchaseForm } from "../components/finance/credit-cards/purchase";
import { useCardOperation } from "../components/finance/credit-cards/operation";
import { CardGate } from "../components/finance/credit-cards/screens";
import { summaryFixture, planFixture, scheduleFixture, statementFixture, fixturePage } from "../lib/credit-cards/fixtures";
import { billingDate } from "../lib/credit-cards/dates";
import { ApiError } from "../lib/api/client";
import { cardApi } from "../lib/credit-cards/api";
import { operationStorageKey } from "../lib/financial-operations";
import { CardPaymentScreen } from "../components/finance/credit-cards/payment";
import { StatementActions } from "../components/finance/credit-cards/statement-actions";

const mocks = vi.hoisted(() => ({ data: vi.fn(), push: vi.fn(), enabled: true }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(),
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
    expect(screen.getByRole("heading", { name: "Other unpaid or overdue statements" })).toBeInTheDocument();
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
    expect(mocks.data.mock.calls[0]![1].json).toMatchObject({ source_account_id: 4, amount: "1800.00", expected_version: 2 });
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
    expect(mocks.data.mock.calls[0]![1].json).toEqual({ transfer_id: 301, amount: "500.00", expected_version: 2 });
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
