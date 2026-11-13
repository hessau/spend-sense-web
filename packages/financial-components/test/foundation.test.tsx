import DashboardRounded from "@mui/icons-material/DashboardRounded";
import { render, screen } from "@testing-library/react";
import {
  AppShell,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  SpendSenseProvider
} from "../src";

function renderWithProvider(ui: React.ReactElement) {
  return render(
    <SpendSenseProvider locale="es-MX" currency="MXN" defaultMode="light">
      {ui}
    </SpendSenseProvider>
  );
}

describe("FE-01 foundation components", () => {
  it("renders shared states with accessible status semantics", () => {
    renderWithProvider(
      <>
        <LoadingState label="Loading accounts" />
        <EmptyState title="No accounts yet" description="Add your first account." />
        <ErrorState title="Accounts could not load" description="Try again." />
      </>
    );

    expect(screen.getByRole("status", { name: "Loading accounts" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No accounts yet" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("marks the active navigation item and exposes mobile navigation", () => {
    renderWithProvider(
      <AppShell
        navigation={[{ href: "/dashboard", label: "Dashboard", icon: <DashboardRounded />, exact: true }]}
        pathname="/dashboard"
      >
        <PageContainer>Content</PageContainer>
      </AppShell>
    );

    expect(screen.getAllByRole("link", { name: "Dashboard" }).length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Primary navigation").length).toBe(1);
    expect(screen.getAllByRole("link", { name: "Dashboard" }).some((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(screen.getByLabelText("Mobile navigation")).toBeInTheDocument();
  });
});
