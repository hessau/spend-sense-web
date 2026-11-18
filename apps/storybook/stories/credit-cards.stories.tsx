import { Alert, Stack } from "@mui/material";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CardOverviewView, StatementDetailView, StatementsView, InstallmentsView, InstallmentDetailView } from "../../web/components/finance/credit-cards/views";
import { summaryFixture, statementFixture, statementItemsFixture, planFixture, scheduleFixture, allocationsFixture, fixturePage } from "../../web/lib/credit-cards/fixtures";

const meta = {
  title: "Credit cards/Experience",
  component: CardOverviewView,
  args: { name: "Everyday card", status: "active", summary: { status: "ready", value: summaryFixture } },
  decorators: [(Story) => <Stack spacing={3} sx={{ maxWidth: 1120, mx: "auto" }}>
    <Alert severity="info">Design preview · illustrative mock data · no financial operations are connected</Alert>
    <Story />
  </Stack>],
} satisfies Meta<typeof CardOverviewView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Overview: Story = {};
export const Loading: Story = { args: { summary: { status: "loading" } } };
export const Unavailable: Story = {
  args: {
    summary: {
      status: "unavailable",
      message: "Card summary unavailable. Your debt has not been recalculated.",
      retry: fn()
    }
  }
};
export const Stale: Story = { args: { summary: { status: "ready", value: summaryFixture, stale: true, retry: fn() } } };
export const NoLimit: Story = {
  args: {
    summary: {
      status: "ready",
      value: {
        ...summaryFixture,
        credit_limit: null,
        available_credit: null,
        over_limit_amount: null,
        is_over_limit: null
      }
    }
  }
};
export const OverLimit: Story = {
  args: {
    summary: {
      status: "ready",
      value: {
        ...summaryFixture,
        ledger_balance: "-20500.00",
        outstanding_debt: "20500.00",
        available_credit: "0.00",
        over_limit_amount: "500.00",
        is_over_limit: true
      }
    }
  }
};
export const EmptyCard: Story = {
  args: {
    summary: {
      status: "ready",
      value: {
        ...summaryFixture,
        ledger_balance: "0.00",
        outstanding_debt: "0.00",
        available_credit: "20000.00",
        next_statement: null,
        unpaid_statement_count: 0,
        unpaid_statement_total: "0",
        overdue_statement_count: 0,
        overdue_statement_total: "0",
        open_statement: null,
        unallocated_payment_amount: "0.00",
        unallocated_payment_count: 0
      }
    }
  }
};
export const Compact: Story = {
  decorators: [(Story) => <div style={{ maxWidth: 320 }}>
    <Story />
  </div>]
};
export const Dark: Story = { globals: { theme: "dark" } };
export const LongContent: Story = { args: { name: "Household purchases and long-term monthly commitments with a very long card name" } };
export const Statements: Story = {
  render: () => <StatementsView
    accountId={10}
    state={{
      status: "ready",
      value: fixturePage([summaryFixture.next_statement!, statementFixture, summaryFixture.open_statement!])
    }}
    onPage={fn()}
  />
};
export const StatementDetails: Story = {
  render: () => <StatementDetailView
    statement={statementFixture}
    items={{ status: "ready", value: fixturePage(statementItemsFixture) }}
    payments={{ status: "ready", value: fixturePage(allocationsFixture) }}
    onItemsPage={fn()}
    onPaymentsPage={fn()}
  />
};
export const StatementItemsUnavailable: Story = {
  render: () => <StatementDetailView
    statement={statementFixture}
    items={{ status: "unavailable", message: "Statement items could not be loaded.", retry: fn() }}
    payments={{ status: "ready", value: fixturePage(allocationsFixture) }}
    onItemsPage={fn()}
    onPaymentsPage={fn()}
  />
};
export const DraftStatement: Story = {
  render: () => <StatementDetailView
    statement={summaryFixture.open_statement!}
    items={{ status: "ready", value: fixturePage([]) }}
    payments={{ status: "ready", value: fixturePage([]) }}
    onItemsPage={fn()}
    onPaymentsPage={fn()}
  />
};
export const InstallmentPlans: Story = {
  render: () => <InstallmentsView
    accountId={10}
    state={{ status: "ready", value: fixturePage([planFixture]) }}
    onPage={fn()}
  />
};
export const InstallmentDetails: Story = {
  render: () => <InstallmentDetailView
    plan={planFixture}
    schedule={{ status: "ready", value: fixturePage(scheduleFixture) }}
    onPage={fn()}
  />
};
export const FullyBilled: Story = {
  render: () => <InstallmentDetailView
    plan={{
      ...planFixture,
      status: "fully_billed",
      billed_count: 12,
      remaining_scheduled_amount: "0.00",
      next_installment: null
    }}
    schedule={{
      status: "ready",
      value: fixturePage(scheduleFixture.map((p, i) => ({ ...p, is_billed: true, statement_id: 201 + i })))
    }}
    onPage={fn()}
  />
};
