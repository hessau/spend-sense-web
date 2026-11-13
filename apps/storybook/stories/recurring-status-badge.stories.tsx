import Stack from "@mui/material/Stack";
import { RecurringStatusBadge } from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Financial components/RecurringStatusBadge",
  component: RecurringStatusBadge,
  args: {
    cadence: "monthly",
    status: "active",
    nextOccurrence: new Date(2026, 8, 1)
  }
} satisfies Meta<typeof RecurringStatusBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Statuses: Story = {
  render: () => (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
      <RecurringStatusBadge cadence="weekly" status="active" />
      <RecurringStatusBadge cadence="monthly" status="due-soon" nextOccurrence={new Date(2026, 7, 26)} />
      <RecurringStatusBadge cadence="quarterly" status="overdue" />
      <RecurringStatusBadge cadence="yearly" status="paused" />
      <RecurringStatusBadge cadence="custom" customCadenceLabel="Every 10 days" />
    </Stack>
  )
};

export const Compact: Story = {
  args: { compact: true }
};

export const Disabled: Story = {
  args: { disabled: true }
};

export const Loading: Story = {
  args: { loading: true }
};

export const LongContent: Story = {
  args: {
    cadence: "custom",
    customCadenceLabel: "Every second business day of the month"
  }
};

export const MobileViewport: Story = {
  parameters: {
    viewport: { defaultViewport: "mobile1" }
  }
};

export const DarkMode: Story = {
  globals: { theme: "dark" }
};
