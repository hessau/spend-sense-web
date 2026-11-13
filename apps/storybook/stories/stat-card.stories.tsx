import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import { AmountDisplay, StatCard } from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

const meta = {
  title: "Financial components/StatCard",
  component: StatCard,
  args: {
    title: "Available this month",
    value: <AmountDisplay money={{ amountMinor: 245000 }} tone="neutral" size="large" />,
    supportingText: "After recurring commitments",
    icon: <AccountBalanceWalletRounded />,
    trend: {
      value: "8.2%",
      label: "more than July",
      direction: "up",
      sentiment: "positive"
    }
  },
  decorators: [(Story) => <div style={{ maxWidth: 380 }}><Story /></div>]
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Interactive: Story = {
  args: { onClick: fn() }
};

export const Selected: Story = {
  args: { selected: true, onClick: fn() }
};

export const Compact: Story = {
  args: { compact: true }
};

export const Disabled: Story = {
  args: { disabled: true, onClick: fn() }
};

export const Loading: Story = {
  args: { loading: true }
};

export const LongContent: Story = {
  args: {
    title: "Available after all recurring household commitments",
    supportingText: "Includes loans, subscriptions, utilities, and scheduled transfers"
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
