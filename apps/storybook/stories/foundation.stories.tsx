import DashboardRounded from "@mui/icons-material/DashboardRounded";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import HomeRounded from "@mui/icons-material/HomeRounded";
import {
  AppShell,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  SpendSenseBadge,
  SpendSenseButton,
  SpendSenseCard,
  SpendSenseDialog,
  SpendSenseTable,
  SpendSenseTextField,
  UnauthorizedState
} from "@spendsense/financial-components";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

const meta = {
  title: "Foundation/FE-01",
  parameters: { layout: "fullscreen" }
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Shell: Story = {
  render: () => (
    <AppShell
      pathname="/dashboard"
      navigation={[
        { href: "/dashboard", label: "Dashboard", icon: <DashboardRounded />, exact: true },
        { href: "/foundation", label: "Foundation", icon: <HomeRounded />, exact: true }
      ]}
      secondaryNavigation={[{ href: "/settings", label: "Settings", icon: <HomeRounded /> }]}
      title="Foundation preview"
    >
      <PageContainer sx={{ py: { xs: 4, md: 6 } }}>
        <PageHeader title="Responsive application shell" description="The sidebar begins at the documented md breakpoint and mobile navigation preserves the primary destinations." />
      </PageContainer>
    </AppShell>
  )
};

export const States: Story = {
  render: () => (
    <PageContainer sx={{ py: 4 }}>
      <div style={{ display: "grid", gap: 24 }}>
        <LoadingState label="Loading recent transactions" />
        <EmptyState title="No transactions yet" description="Add income or an expense to see activity here." action={{ label: "Add transaction", href: "#" }} />
        <ErrorState title="Transactions could not load" description="Your existing data is safe. Try again." action={{ label: "Try again", href: "#" }} />
        <UnauthorizedState />
      </div>
    </PageContainer>
  )
};

export const ControlsAndData: Story = {
  render: () => (
    <PageContainer sx={{ py: 4 }}>
      <div style={{ display: "grid", gap: 24, maxWidth: 720 }}>
        <SpendSenseCard sx={{ p: 3 }}>
          <div style={{ display: "grid", gap: 16 }}>
            <SpendSenseTextField label="Account name" defaultValue="Everyday account" />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <SpendSenseButton variant="contained">Save account</SpendSenseButton>
              <SpendSenseButton variant="outlined">Cancel</SpendSenseButton>
              <SpendSenseBadge badgeContent={3} color="primary"><ErrorOutlineRounded /></SpendSenseBadge>
            </div>
          </div>
        </SpendSenseCard>
        <SpendSenseTable aria-label="Foundation data table" mobileFallback={<p>Mobile list alternative</p>}>
          <tbody><tr><td>Everyday account</td><td>MXN</td></tr><tr><td>Main checking</td><td>MXN</td></tr></tbody>
        </SpendSenseTable>
      </div>
    </PageContainer>
  )
};

export const Dialog: Story = {
  render: function DialogStory() {
    const [open, setOpen] = useState(true);
    return (
      <PageContainer sx={{ py: 4 }}>
        <SpendSenseButton variant="contained" onClick={() => setOpen(true)}>Open dialog</SpendSenseButton>
        <SpendSenseDialog open={open} onClose={() => setOpen(false)} aria-labelledby="foundation-dialog-title">
          <div style={{ padding: 24 }}>
            <h2 id="foundation-dialog-title">Review this action</h2>
            <p>Dialog focus and responsive sizing are provided by the shared MUI foundation.</p>
            <SpendSenseButton variant="contained" onClick={() => setOpen(false)}>Close</SpendSenseButton>
          </div>
        </SpendSenseDialog>
      </PageContainer>
    );
  }
};
