import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import type { MonthResults, OutlookMonth } from "../features/budgets/api/models";
import { OutlookScreen } from "../features/budgets/screens/outlook-screen";
import { PastScreen } from "../features/budgets/screens/past-screen";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: vi.fn() }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  currencies: [{ id: 1, code: "MXN", decimal_places: 2 }, { id: 2, code: "USD", decimal_places: 2 }],
}) }));

const mxn = { currency_id: 1, currency_code: "MXN" };
const usd = { currency_id: 2, currency_code: "USD" };
const phone: MonthResults["items"][number] = { ...mxn, id: 6, type: "expense", name: "Phone", category_id: 2, expected_date: "2026-12-20",
  included: true, status: "partially_paid", planned_amount: "30", linked_amount: "12.5", carried_over: true };
// The API's answers. The amounts do not add up on purpose: the page must show them as they are.
const results = (month: string, items = [phone]): MonthResults => ({ month, items, totals: [
  { ...mxn, planned_income: "1", received_income: "2", planned_expenses: "31", paid_expenses: "13" }] });
const months: OutlookMonth[] = [
  { month: "2027-02", figures: [{ ...mxn, income: "10000", expenses: "8000", card_payments: "300", money_left: "-250.5", health: "needs_reserve" }] },
  { month: "2027-03", figures: [{ ...mxn, income: "0", expenses: "0", card_payments: "0", money_left: "7", health: "covered" },
    { ...usd, income: "0", expenses: "5", card_payments: "0", money_left: "-5", health: "short" }] },
];
let answers: Record<string, unknown>;

beforeEach(() => {
  answers = {
    "budget-outlook": { months, closing_pending: false, roles_missing: false },
    budgets: [{ month: "2026-12" }, { month: "2026-10" }],
    "budgets/2026-12/results": results("2026-12"),
    "budgets/2026-10/results": results("2026-10", []),
  };
  mocks.data.mockReset().mockImplementation(async (path: string) => {
    const answer = answers[path];
    if (answer === undefined) throw new Error(path);
    if (answer instanceof Error) throw answer;
    return answer;
  });
});
afterEach(cleanup);

const show = (page: React.ReactNode) => render(<SpendSenseProvider locale="es-MX" currency="MXN">{page}</SpendSenseProvider>);
const text = (node: HTMLElement) => node.textContent!.replace(/\s/g, " ");

it("shows each currency's months apart, with what they leave and their health", async () => {
  show(<OutlookScreen />);
  const pesos = within(await screen.findByRole("region", { name: "Next months in MXN" }));
  expect(pesos.getAllByRole("heading", { level: 3 }).map(text)).toEqual(["febrero de 2027", "marzo de 2027"]);
  expect(pesos.getByText(/-MXN.250\.50/)).toBeInTheDocument();
  expect(pesos.getByText("Needs your reserve")).toBeInTheDocument();
  expect(pesos.getAllByRole("definition").slice(0, 3).map(text)).toEqual(["MXN 10,000.00", "MXN 8,000.00", "MXN 300.00"]);
  const dollars = within(screen.getByRole("region", { name: "Next months in USD" }));
  expect(dollars.getAllByRole("heading", { level: 3 }).map(text)).toEqual(["marzo de 2027"]);
  expect(dollars.getByText("Not enough, even with your reserve")).toBeInTheDocument();
  expect(screen.getByText(/leaves out new card purchases, one-time items of later months, and what you have not carried over/)).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("says when the months ahead are not complete", async () => {
  answers["budget-outlook"] = { months, closing_pending: true, roles_missing: true };
  show(<OutlookScreen />);
  expect(await screen.findByText(/A card has a bill to close/)).toBeInTheDocument();
  expect(screen.getByText(/Some accounts have no role this month/)).toBeInTheDocument();
});

it("opens the newest past month, and another when it is chosen", async () => {
  show(<PastScreen />);
  const totals = within(await screen.findByRole("region", { name: "Totals in MXN" }));
  expect(totals.getAllByRole("definition").map(text)).toEqual(["MXN 1.00", "MXN 2.00", "MXN 31.00", "MXN 13.00"]);
  const items = within(screen.getByRole("region", { name: "Planned items" }));
  expect(items.getByRole("heading", { name: "Phone" })).toBeInTheDocument();
  expect(items.getByText("Partly paid")).toBeInTheDocument();
  expect(items.getByText("Rest carried over")).toBeInTheDocument();
  expect(items.getAllByRole("definition").map(text)).toEqual(["MXN 30.00", "MXN 12.50"]);
  await userEvent.selectOptions(screen.getByLabelText("Month"), "octubre de 2026");
  expect(await screen.findByText("Nothing was planned in this month.")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Phone" })).not.toBeInTheDocument();
});

it("says when there is no past month yet", async () => {
  answers.budgets = [];
  show(<PastScreen />);
  expect(await screen.findByText(/There are no past months yet/)).toBeInTheDocument();
});

it.each([["outlook", <OutlookScreen key="o" />, "budget-outlook"], ["past", <PastScreen key="p" />, "budgets"]])(
  "asks to set up the budget first, or to try again, on the %s page", async (_, page, path) => {
    const answer = answers[path];
    answers[path] = new ApiError(409, { code: "budget_setup_required" });
    show(page);
    expect(await screen.findByText(/Set up your budget first/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to this month" })).toHaveAttribute("href", "/budgets");
    cleanup();
    answers[path] = new Error("Offline");
    show(page);
    expect(await screen.findByText("Offline")).toBeInTheDocument();
    answers[path] = answer;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect((await screen.findAllByRole("region")).length).toBeGreaterThan(0);
  });
