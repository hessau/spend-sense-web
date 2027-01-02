import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { DatePicker, SpendSenseProvider } from "../src";
import type { DatePickerProps } from "../src";

afterEach(cleanup);
function show(props: Partial<DatePickerProps> = {}) {
  const changed = vi.fn();
  function Example() {
    const [value, setValue] = useState(props.value ?? "2026-11-20");
    return <DatePicker label="Billing date" {...props} value={value} onChange={(next) => { changed(next); setValue(next); }} />;
  }
  render(<SpendSenseProvider locale="en-US" currency="USD"><Example /></SpendSenseProvider>);
  return changed;
}
it("shows only month and day while preserving the complete controlled date", async () => {
  const changed = show({ mode: "month-day", required: true });
  expect(screen.getByRole("combobox", { name: /Billing date/ })).toHaveValue("November 20");
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).queryByRole("spinbutton", { name: "Year" })).not.toBeInTheDocument();
  expect(dialog).not.toHaveTextContent("2026");
  await userEvent.selectOptions(within(dialog).getByRole("combobox", { name: "Month" }), "11");
  await userEvent.click(within(dialog).getByRole("gridcell", { name: "December 5" }));
  expect(changed).toHaveBeenCalledWith("2026-12-05");
  expect(screen.getByRole("combobox", { name: /Billing date/ })).toHaveValue("December 5");
});
it("supports arrow keys, month boundaries, Enter and focus restoration", async () => {
  const changed = show({ mode: "month-day", value: "2026-12-31" });
  const trigger = screen.getByRole("button", { name: "Choose billing date" });
  await userEvent.click(trigger);
  await waitFor(() => expect(screen.getByRole("gridcell", { name: "December 31" })).toHaveFocus());
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("gridcell", { name: "January 1" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenCalledWith("2027-01-01");
  expect(trigger).toHaveFocus();
});
it("limits dates and months, and Cancel/Escape never change the value", async () => {
  const changed = show({ mode: "month-day", value: "2026-11-20", min: "2026-12-05", max: "2026-12-10" });
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  expect(screen.getByRole("gridcell", { name: "December 4" })).toBeDisabled();
  expect(screen.getByRole("gridcell", { name: "December 11" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(changed).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  await userEvent.keyboard("{Escape}");
  expect(changed).not.toHaveBeenCalled();
});
it("renders leap days only in valid reference years and offers a full-date mode", async () => {
  const changed = show({ value: "2028-02-20" });
  expect(screen.getByRole("combobox", { name: /Billing date/ })).toHaveValue("February 20, 2028");
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  expect(screen.getByRole("spinbutton", { name: "Year" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("gridcell", { name: "February 29, 2028" }));
  expect(changed).toHaveBeenCalledWith("2028-02-29");
});
it("exposes disabled and error/helper states without opening disabled controls", async () => {
  show({ mode: "month-day", disabled: true, error: true, helperText: "Choose a valid billing date." });
  expect(screen.getByRole("combobox", { name: /Billing date/ })).toBeDisabled();
  expect(screen.getByRole("combobox", { name: /Billing date/ })).toHaveAttribute("aria-invalid", "true");
  fireEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("opens an out-of-range value inside a maximum-only boundary", async () => {
  show({ mode: "month-day", value: "2028-02-20", max: "2026-12-10" });
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  await waitFor(() => expect(screen.getByRole("gridcell", { name: "December 10" })).toHaveFocus());
  expect(screen.getByRole("gridcell", { name: "December 11" })).toBeDisabled();
});
it("submits an ISO value and allows clearing optional dates", async () => {
  const changed = show({ mode: "month-day", name: "billing_date" });
  expect(document.querySelector('input[name="billing_date"]')).toHaveValue("2026-11-20");
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  await userEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(changed).toHaveBeenCalledWith("");
  expect(screen.getByRole("combobox", { name: /Billing date/ })).toHaveValue("");
});
it("can edit the year in full-date mode without allowing invalid leap dates", async () => {
  show({ value: "2028-02-20" });
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  const year = screen.getByRole("spinbutton", { name: "Year" });
  await userEvent.clear(year);
  await userEvent.type(year, "2027");
  expect(screen.queryByRole("gridcell", { name: "February 29, 2027" })).not.toBeInTheDocument();
  expect(screen.getByRole("gridcell", { name: "February 28, 2027" })).toBeEnabled();
});
it("lists short month names beside the year, and whole ones when there is no year", async () => {
  const months = () => within(screen.getByRole("combobox", { name: "Month" })).getAllByRole("option").map((option) => option.textContent);
  show({ value: "2028-02-20" });
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  expect(months().slice(0, 3)).toEqual(["Jan", "Feb", "Mar"]);
  cleanup();
  show({ mode: "month-day" });
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  expect(months().slice(0, 3)).toEqual(["January", "February", "March"]);
});
it("marks a whole year that the allowed dates do not accept, and not one still being typed", async () => {
  show({ value: "2026-06-15", max: "2026-12-31" });
  await userEvent.click(screen.getByRole("button", { name: "Choose billing date" }));
  const year = screen.getByRole("spinbutton", { name: "Year" });
  expect(year).toHaveAttribute("aria-invalid", "false");
  await userEvent.clear(year);
  await userEvent.type(year, "20");
  expect(year).toHaveAttribute("aria-invalid", "false");
  await userEvent.type(year, "30");
  expect(year).toHaveValue(2030);
  expect(year).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("gridcell", { name: "June 15, 2026" })).toBeInTheDocument();
  await userEvent.tab();
  expect(year).toHaveValue(2026);
  expect(year).toHaveAttribute("aria-invalid", "false");
});
