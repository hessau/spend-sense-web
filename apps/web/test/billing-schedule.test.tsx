import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SpendSenseProvider } from "@spendsense/financial-components";
import { useState } from "react";
import { BillingDateFields } from "../components/finance/credit-cards/billing-date-fields";
import { missingScheduleMessage, useBillingSchedule } from "../components/finance/credit-cards/billing-schedule";
import { ApiError } from "../lib/api/client";
import { emptyBillingRule } from "../lib/credit-cards/dates";

const mocks = vi.hoisted(() => ({ data: vi.fn() }));
vi.mock("../lib/api/browser", () => ({ data: mocks.data, request: mocks.data }));

const answer = (days: number, due: string) => ({
  closing_day: 20, due_rule: { type: "days_after_close", days }, cycles: [{ closing_date: "2026-11-20", due_date: due }],
});
function Form() {
  const [draft, setDraft] = useState({ ...emptyBillingRule });
  const schedule = useBillingSchedule("2026-11-20", draft);
  return <>
    <BillingDateFields closingDate="2026-11-20" draft={draft} schedule={schedule} onClosingDate={vi.fn()} onDraft={setDraft} />
    <output>{missingScheduleMessage(schedule) ?? (schedule.preview ? "ready" : "incomplete")}</output>
  </>;
}
const state = () => screen.getAllByRole("status").find((node) => node.tagName === "OUTPUT")!;
const days = () => screen.getByRole("spinbutton", { name: /Days after closing/ });
const type = (value: string) => fireEvent.change(days(), { target: { value } });

beforeEach(() => { mocks.data.mockReset(); render(<SpendSenseProvider locale="es-MX" currency="MXN"><Form /></SpendSenseProvider>); });
afterEach(cleanup);

it("shows the dates the API returns and asks once after typing stops", async () => {
  mocks.data.mockResolvedValue(answer(15, "2026-12-05"));
  expect(state()).toHaveTextContent("incomplete");
  type("1"); type("15");
  expect(state()).toHaveTextContent("still loading");
  expect(await screen.findByText(/Due 5 dic 2026/)).toBeInTheDocument();
  expect(state()).toHaveTextContent("ready");
  expect(mocks.data.mock.calls).toEqual([["billing-schedule-preview", { method: "POST", json: {
    closing_date: "2026-11-20", due_rule: { type: "days_after_close", days: 15 },
  } }]]);
});
it("shows why the API refuses a rule and offers no retry", async () => {
  mocks.data.mockRejectedValue(new ApiError(400, { code: "validation_error", message: "Invalid", fieldErrors: { due_rule: ["Use 1 to 90 days"] } }));
  type("91");
  await waitFor(() => expect(state()).toHaveTextContent("Use 1 to 90 days"));
  expect(days()).toHaveAccessibleDescription("Use 1 to 90 days");
  expect(days()).toBeInvalid();
  expect(screen.queryByRole("button", { name: "Load again" })).not.toBeInTheDocument();
});
it("keeps what was typed when the API does not answer and loads the dates again", async () => {
  mocks.data.mockRejectedValueOnce(new ApiError(0, { code: "network_error", message: "Lost" })).mockResolvedValue(answer(15, "2026-12-05"));
  type("15");
  const retry = await screen.findByRole("button", { name: "Load again" });
  expect(state()).toHaveTextContent("could not be loaded");
  expect(days()).toHaveValue(15);
  fireEvent.click(retry);
  expect(await screen.findByText(/Due 5 dic 2026/)).toBeInTheDocument();
  expect(state()).toHaveTextContent("ready");
});
it("ignores a late answer for an earlier rule", async () => {
  let late!: (value: unknown) => void;
  mocks.data.mockImplementationOnce(() => new Promise((resolve) => { late = resolve; })).mockResolvedValue(answer(10, "2026-11-30"));
  type("15");
  await waitFor(() => expect(mocks.data).toHaveBeenCalledTimes(1));
  type("10");
  expect(await screen.findByText(/Due 30 nov 2026/)).toBeInTheDocument();
  late(answer(15, "2026-12-05"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(screen.getByText(/Due 30 nov 2026/)).toBeInTheDocument();
  expect(screen.queryByText(/Due 5 dic 2026/)).not.toBeInTheDocument();
});
it("treats an answer for another closing date as missing", async () => {
  mocks.data.mockResolvedValue({ ...answer(15, "2026-12-05"), cycles: [{ closing_date: "2026-10-20", due_date: "2026-11-04" }] });
  type("15");
  expect(await screen.findByRole("button", { name: "Load again" })).toBeInTheDocument();
  expect(state()).toHaveTextContent("could not be loaded");
});
