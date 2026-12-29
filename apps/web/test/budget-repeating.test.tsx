import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { RepeatingScreen } from "../features/budgets/screens/repeating-screen";
import type { Template } from "../features/budgets/api/models";
import { ApiError } from "../lib/api/client";

const mocks = vi.hoisted(() => ({ data: vi.fn(), request: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.request }));
vi.mock("../components/finance/workspace", () => ({ useFinance: () => ({
  userId: 1, accounts: [], cardsEnabled: false,
  currencies: [{ id: 1, code: "MXN", decimal_places: 2 }],
  categories: [{ id: 1, name: "Salary", type: "income", status: "active" }, { id: 2, name: "Housing", type: "expense", status: "active" }],
}) }));

const rent = { type: "expense", name: "Rent", category_id: 2, currency_id: 1, amount: "8000.5", every: "month", day: 5, second_day: null, month: null } as const;
const pay = { type: "income", name: "Pay", category_id: 1, currency_id: 1, amount: "900", every: "half_month", day: 15, second_day: 31, month: null } as const;
const bonus = { ...pay, name: "Bonus", every: "year", second_day: null, month: 12 } as const;
let saved: Template[];
const add = vi.fn();
const change = vi.fn();

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  saved = [{ ...bonus, id: 4, version: 1 }, { ...pay, id: 3, version: 1 }, { ...rent, id: 2, version: 7 }];
  add.mockReset().mockImplementation(async ({ template }) => { saved = [...saved, { ...template, id: 9, version: 1 }]; return { id: 9, version: 1 }; });
  change.mockReset().mockImplementation(async (path: string, { template }) => {
    saved = saved.map((old) => path === `budget-templates/${old.id}` ? { ...old, ...template, version: old.version + 1 } : old);
  });
  mocks.request.mockReset().mockImplementation(async () => { saved = saved.slice(0, 2); });
  mocks.data.mockReset().mockImplementation(async (path: string, options?: { method: string; json: unknown; headers: Record<string, string> }) =>
    !options ? saved : options.method === "POST" ? add(options.json, options.headers["Idempotency-Key"]) : change(path, options.json));
});
afterEach(cleanup);

const show = () => render(<SpendSenseProvider locale="es-MX" currency="MXN"><RepeatingScreen /></SpendSenseProvider>);
const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));
const field = (name: RegExp) => screen.getByLabelText(name);
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
async function type(name: RegExp, text: string) {
  await userEvent.clear(field(name));
  await userEvent.type(field(name), text);
}

it("lists what repeats and when", async () => {
  show();
  const list = within(await screen.findByRole("region", { name: "What repeats" }));
  expect(list.getByText("Every month: 5")).toBeInTheDocument();
  expect(list.getByText("Twice a month: 15, Last day")).toBeInTheDocument();
  expect(list.getByText("Every year: diciembre, 15")).toBeInTheDocument();
  expect(list.getByText(/MXN.8,000\.50/)).toBeInTheDocument();
  // It must not look like a change to the current month.
  expect(screen.getByText(/count from the next month you start/)).toBeInTheDocument();
});

it("says to set up the budget first", async () => {
  mocks.data.mockImplementationOnce(async () => { throw new ApiError(409, { code: "budget_setup_required" }); });
  show();
  expect(await screen.findByText(/Set up your budget first/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to this month" })).toHaveAttribute("href", "/budgets");
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
});

it("offers to try again when the list cannot be loaded", async () => {
  mocks.data.mockImplementationOnce(async () => { throw new ApiError(500, { code: "internal_error" }); });
  show();
  await press("Try again");
  expect(await screen.findByRole("heading", { name: "Rent" })).toBeInTheDocument();
});

it("adds something for the months to come only", async () => {
  show();
  await press("Add repeating item");
  await type(/^Name/, "Gym");
  await userEvent.selectOptions(field(/^Category/), "Housing");
  await userEvent.selectOptions(field(/^Currency/), "MXN");
  await type(/^Amount/, "40");
  await press("Save");
  // It must say how often.
  expect(field(/^Repeats/)).toBeInvalid();
  expect(add).not.toHaveBeenCalled();
  await userEvent.selectOptions(field(/^Repeats/), "Every month");
  await userEvent.selectOptions(field(/^Day/), "1");
  await press("Save");
  await closed();
  expect(add.mock.calls).toEqual([[{ template: { ...rent, name: "Gym", amount: "40", day: 1 } }, expect.any(String)]]);
  expect(await screen.findByRole("heading", { name: "Gym" })).toBeInTheDocument();
});

it("changes one from the version that was opened", async () => {
  show();
  await press("Edit Rent (Every month: 5)");
  expect(field(/^Repeats/)).toHaveDisplayValue("Every month");
  await userEvent.selectOptions(field(/^Repeats/), "Every year");
  await userEvent.selectOptions(field(/^Month/), "enero");
  await press("Save");
  await closed();
  expect(change.mock.calls).toEqual([["budget-templates/2", { template: { ...rent, every: "year", month: 1 }, expected_version: 7 }]]);
  expect(await screen.findByText("Every year: enero, 5")).toBeInTheDocument();
});

it("shows the current values when one changed in another tab", async () => {
  change.mockImplementationOnce(async () => {
    saved = [{ ...rent, id: 2, version: 8, amount: "7000" }];
    throw new ApiError(409, { code: "budget_version_conflict" });
  });
  show();
  await press("Edit Rent (Every month: 5)");
  await press("Save");
  await closed();
  expect(screen.getByText(/changed in another tab/)).toBeInTheDocument();
  expect(await screen.findByText(/MXN.7,000\.00/)).toBeInTheDocument();
});

it("offers to load again when the list after a change could not be read", async () => {
  show();
  await screen.findByRole("heading", { name: "Rent" });
  mocks.request.mockImplementationOnce(async () => {
    saved = saved.slice(0, 2);
    mocks.data.mockImplementationOnce(async () => { throw new ApiError(503, { code: "unavailable" }); });
  });
  await press("Stop Rent (Every month: 5)");
  await press("Stop");
  await press("Try again");
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Rent" })).not.toBeInTheDocument());
});

it("shows an income again as it was sent when its answer was lost", async () => {
  add.mockRejectedValueOnce(new ApiError(503, { code: "unavailable" }));
  const first = show();
  await press("Add repeating item");
  await userEvent.selectOptions(field(/^Type/), "Income");
  await type(/^Name/, "Rent received");
  await userEvent.selectOptions(field(/^Category/), "Salary");
  await userEvent.selectOptions(field(/^Currency/), "MXN");
  await type(/^Amount/, "40");
  await userEvent.selectOptions(field(/^Repeats/), "Every month");
  await userEvent.selectOptions(field(/^Day/), "1");
  await press("Save");
  await screen.findByRole("button", { name: "Retry original request" });
  first.unmount();
  show();
  expect(await screen.findByLabelText(/^Type/)).toHaveValue("income");
  expect(field(/^Category/)).toHaveDisplayValue("Salary");
});

it("asks before it stops one", async () => {
  show();
  await press("Stop Rent (Every month: 5)");
  const question = within(await screen.findByRole("dialog", { name: "Stop repeating “Rent”?" }));
  expect(question.getByText(/What is already planned stays/)).toBeInTheDocument();
  await press("Stop");
  await closed();
  expect(mocks.request.mock.calls).toEqual([["budget-templates/2?expected_version=7", { method: "DELETE" }]]);
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Rent" })).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { name: "What repeats" })).toHaveFocus();
});
