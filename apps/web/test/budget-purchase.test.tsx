import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import type { PurchasePreview } from "../features/budgets/api/models";
import { PurchaseScreen } from "../features/budgets/screens/purchase-screen";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: vi.fn() }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, currencies: [{ id: 1, code: "MXN", decimal_places: 2 }, { id: 2, code: "USD", decimal_places: 2 }],
}) }));

// The API's answer. The amounts do not add up on purpose: the page must show them as they are.
const answer: PurchasePreview = { currency_id: 1, currency_code: "MXN", health: "needs_reserve", health_without: "covered", closing_pending: false, roles_missing: false, months: [
  { month: "2026-12", payment: "0", money_left_without: "3000", money_left_with: "3001", health: "covered" },
  { month: "2027-01", payment: "33.34", money_left_without: "10", money_left_with: "-20.5", health: "needs_reserve" },
] };
const preview = vi.fn();
let currentMonth: string | null;

beforeEach(() => {
  currentMonth = "2026-12";
  preview.mockReset().mockResolvedValue(answer);
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { json: unknown }) =>
    path === "budget-purchase-preview" ? preview(options?.json)
      : { setup_required: !currentMonth, timezone: "America/Mexico_City", current_month: currentMonth });
});
afterEach(cleanup);

const text = (node: HTMLElement) => node.textContent!.replace(/\s/g, " ");
const check = () => userEvent.click(screen.getByRole("button", { name: "Check" }));
async function fill(price = "100") {
  render(<SpendSenseProvider locale="es-MX" currency="MXN"><PurchaseScreen /></SpendSenseProvider>);
  await userEvent.type(await screen.findByLabelText(/Price/), price);
  await userEvent.selectOptions(screen.getByLabelText(/Currency/), "MXN");
}

it("asks about the purchase and shows each month with and without it", async () => {
  await fill();
  const first = screen.getByLabelText("First payment");
  expect(within(first).getAllByRole("option").map(text)).toHaveLength(13);
  await userEvent.selectOptions(first, "enero de 2027");
  const payments = screen.getByLabelText(/Monthly payments/);
  await userEvent.clear(payments);
  await userEvent.type(payments, "3");
  await check();
  const months = within(await screen.findByRole("region", { name: "Money left each month" }));
  expect(preview).toHaveBeenCalledExactlyOnceWith({ currency_id: 1, amount: "100", first_month: "2027-01", payments: 3 });
  expect(screen.getByRole("status")).toHaveTextContent("At least one month would need your reserve.");
  expect(screen.queryByText(/^Without the purchase, /)).not.toBeInTheDocument();
  expect(months.getAllByRole("heading", { level: 3 }).map(text)).toEqual(["diciembre de 2026", "enero de 2027"]);
  expect(months.getAllByRole("definition").map(text)).toEqual(
    ["MXN 0.00", "MXN 3,000.00", "MXN 3,001.00", "MXN 33.34", "MXN 10.00", "-MXN 20.50"]);
});

it("removes the answer when the form changes", async () => {
  await fill();
  await check();
  await screen.findByRole("region", { name: "Money left each month" });
  await userEvent.type(screen.getByLabelText(/Price/), "0");
  expect(screen.queryByRole("region", { name: "Money left each month" })).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("does not blame the purchase for a problem that is already there", async () => {
  preview.mockResolvedValue({ ...answer, health: "short", health_without: "short" });
  await fill();
  await check();
  expect(await screen.findByText(/^Without the purchase, at least one month would not have enough already/)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("would not have enough, even with your reserve");
});

it("says when the purchase makes an existing problem worse, and when the figures are not complete", async () => {
  preview.mockResolvedValue({ ...answer, health: "short", health_without: "needs_reserve", closing_pending: true });
  await fill();
  await check();
  expect(await screen.findByText(/^Without the purchase, at least one month would need your reserve already/)).toBeInTheDocument();
  expect(screen.getByText(/A card has a bill to close/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Check" })).toHaveFocus();
});

it("does not accept more payments than the API", async () => {
  await fill();
  const payments = screen.getByLabelText(/Monthly payments/);
  for (const [value, valid] of [["24", true], ["25", false], ["0", false]] as const) {
    await userEvent.clear(payments);
    await userEvent.type(payments, value);
    if (valid) expect(payments).toBeValid(); else expect(payments).toBeInvalid();
  }
  await check();
  expect(preview).not.toHaveBeenCalled();
});

it("does not send a wrong price, and can ask again after a refusal", async () => {
  await fill("1.001");
  await check();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a price above zero with at most 2 decimal places.");
  expect(preview).not.toHaveBeenCalled();
  preview.mockRejectedValueOnce(new ApiError(400, { code: "validation_error", message: "Check the input" }));
  await userEvent.clear(screen.getByLabelText(/Price/));
  await userEvent.type(screen.getByLabelText(/Price/), "0.01");
  await check();
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  await check();
  expect(await screen.findByRole("region", { name: "Money left each month" })).toBeInTheDocument();
});

it("asks to set up the budget first", async () => {
  currentMonth = null;
  render(<SpendSenseProvider locale="es-MX" currency="MXN"><PurchaseScreen /></SpendSenseProvider>);
  expect(await screen.findByText(/Set up your budget first/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/Price/)).not.toBeInTheDocument();
});
