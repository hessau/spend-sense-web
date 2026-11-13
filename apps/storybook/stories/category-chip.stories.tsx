import HomeRounded from "@mui/icons-material/HomeRounded";
import LocalGroceryStoreRounded from "@mui/icons-material/LocalGroceryStoreRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import SwapHorizRounded from "@mui/icons-material/SwapHorizRounded";
import Stack from "@mui/material/Stack";
import { CategoryChip } from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

const meta = {
  title: "Financial components/CategoryChip",
  component: CategoryChip,
  args: {
    label: "Groceries",
    icon: <LocalGroceryStoreRounded />,
    tone: "expense"
  }
} satisfies Meta<typeof CategoryChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
      <CategoryChip label="Housing" icon={<HomeRounded />} tone="brand" />
      <CategoryChip label="Income" icon={<SavingsRounded />} tone="income" />
      <CategoryChip label="Groceries" icon={<LocalGroceryStoreRounded />} tone="expense" />
      <CategoryChip label="Transfer" icon={<SwapHorizRounded />} tone="transfer" />
      <CategoryChip label="Other" tone="neutral" />
    </Stack>
  )
};

export const Selected: Story = {
  args: { selected: true, onClick: fn() }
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
  args: { label: "Household groceries and everyday essentials" }
};

export const MobileViewport: Story = {
  parameters: {
    viewport: { defaultViewport: "mobile1" }
  }
};

export const DarkMode: Story = {
  globals: { theme: "dark" }
};
