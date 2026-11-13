import LocalGroceryStoreRounded from "@mui/icons-material/LocalGroceryStoreRounded";
import { TransactionRow } from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

const meta = {
  title: "Financial components/TransactionRow",
  component: TransactionRow,
  args: {
    merchant: "La Comer",
    description: "Weekly groceries for the household",
    occurredAt: new Date(2026, 7, 23),
    money: { amountMinor: -8620 },
    tone: "expense",
    category: { label: "Groceries", icon: <LocalGroceryStoreRounded /> },
    accountLabel: "Everyday card",
    onClick: fn()
  }
} satisfies Meta<typeof TransactionRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const PendingRecurring: Story = {
  args: { status: "pending", recurring: true }
};

export const Selected: Story = {
  args: { selected: true }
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
    merchant: "A very long merchant name that should remain readable",
    description: "A long transaction description that demonstrates responsive truncation and wrapping",
    accountLabel: "Shared household credit account"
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
