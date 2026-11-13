import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { AmountDisplay } from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Financial components/AmountDisplay",
  component: AmountDisplay,
  args: {
    money: { amountMinor: -8620 },
    tone: "auto",
    size: "medium"
  }
} satisfies Meta<typeof AmountDisplay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
      <AmountDisplay money={{ amountMinor: 4200000 }} tone="income" size="large" />
      <AmountDisplay money={{ amountMinor: -1850750 }} tone="expense" size="large" />
      <AmountDisplay money={{ amountMinor: 250000 }} tone="transfer" size="large" />
      <AmountDisplay money={{ amountMinor: 0 }} tone="neutral" size="large" />
    </Stack>
  )
};

export const CurrencyPrecision: Story = {
  render: () => (
    <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
      <Typography variant="caption">MXN · two decimal places</Typography>
      <AmountDisplay money={{ amountMinor: 123456, currency: "MXN" }} tone="neutral" />
      <Typography variant="caption">JPY · zero decimal places</Typography>
      <AmountDisplay money={{ amountMinor: 123456, currency: "JPY" }} tone="neutral" />
      <Typography variant="caption">KWD · three decimal places</Typography>
      <AmountDisplay money={{ amountMinor: 123456, currency: "KWD" }} tone="neutral" />
    </Stack>
  )
};

export const Loading: Story = {
  args: { loading: true }
};

export const LargeValue: Story = {
  args: {
    money: { amountMinor: 9007199254740991 },
    tone: "neutral",
    size: "large"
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
