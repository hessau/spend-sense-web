import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Box } from "@mui/material";
import { DatePicker } from "@spendsense/financial-components";
import type { DatePickerProps } from "@spendsense/financial-components";

function ControlledPicker(args: DatePickerProps) {
  const [value, setValue] = useState(args.value);
  return <Box sx={{ maxWidth: 420, mx: "auto", py: 2 }}><DatePicker {...args} value={value} onChange={(next) => { setValue(next); args.onChange(next); }} /></Box>;
}
const meta = {
  title: "Foundation/DatePicker",
  component: DatePicker,
  args: { label: "Date", value: "2026-11-20", onChange: fn() },
  render: (args) => <ControlledPicker key={args.value} {...args} />,
  parameters: { docs: { description: { component: "Controlled calendar using SpendSense theme tokens. Month/day mode hides the year in the field and calendar while retaining a full ISO reference date. Arrow keys move by day/week, Home/End move within the week, Page Up/Down move between months; Enter selects and Escape cancels. Callers own validation and saved date semantics." } } }
} satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof meta>;
export const FullDate: Story = {};
export const MonthAndDay: Story = { args: { mode: "month-day", label: "Statement closing date", required: true, helperText: "Repeats on this day each month." } };
export const Empty: Story = { args: { mode: "month-day", value: "", label: "Statement closing date" } };
export const Bounded: Story = { args: { mode: "month-day", value: "2026-12-05", min: "2026-12-01", max: "2026-12-31", label: "Payment due date" } };
export const Invalid: Story = { args: { mode: "month-day", error: true, helperText: "Payment must follow closing." } };
export const Disabled: Story = { args: { mode: "month-day", disabled: true } };
export const Dark: Story = { args: { mode: "month-day" }, globals: { theme: "dark" } };
export const Mobile: Story = { args: { mode: "month-day" }, parameters: { viewport: { defaultViewport: "mobile1" } } };
