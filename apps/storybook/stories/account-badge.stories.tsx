import Stack from "@mui/material/Stack";
import { AccountBadge } from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

const meta = {
  title: "Financial components/AccountBadge",
  component: AccountBadge,
  args: {
    name: "Main checking",
    type: "checking",
    lastFour: "4821"
  }
} satisfies Meta<typeof AccountBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AccountTypes: Story = {
  render: () => (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
      <AccountBadge name="Wallet" type="cash" />
      <AccountBadge name="Main checking" type="checking" lastFour="4821" />
      <AccountBadge name="Emergency fund" type="savings" lastFour="7734" />
      <AccountBadge name="Everyday card" type="credit" lastFour="1098" />
      <AccountBadge name="Home loan" type="loan" />
      <AccountBadge name="Brokerage" type="investment" />
    </Stack>
  )
};

export const Statuses: Story = {
  render: () => (
    <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
      <AccountBadge name="Connected" type="checking" status="active" />
      <AccountBadge name="Updating" type="credit" status="syncing" />
      <AccountBadge name="Needs attention" type="investment" status="disconnected" />
    </Stack>
  )
};

export const Interactive: Story = {
  args: { onClick: fn() }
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
  args: { name: "Shared household emergency savings account" }
};

export const MobileViewport: Story = {
  parameters: {
    viewport: { defaultViewport: "mobile1" }
  }
};

export const DarkMode: Story = {
  globals: { theme: "dark" }
};
