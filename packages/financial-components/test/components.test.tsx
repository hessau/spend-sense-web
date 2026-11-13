import LocalGroceryStoreRounded from "@mui/icons-material/LocalGroceryStoreRounded";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import {
  AccountBadge,
  AmountDisplay,
  CategoryChip,
  RecurringStatusBadge,
  SpendSenseProvider,
  StatCard,
  TransactionRow
} from "../src";

function renderWithProvider(ui: ReactElement) {
  return render(
    <SpendSenseProvider locale="es-MX" currency="MXN" defaultMode="light">
      {ui}
    </SpendSenseProvider>
  );
}

describe("SpendSense financial components", () => {
  it("requires provider configuration", () => {
    expect(() => render(<AmountDisplay money={{ amountMinor: 100 }} />)).toThrow(
      /SpendSenseProvider/
    );
  });

  it("formats provider and overridden currencies", () => {
    renderWithProvider(
      <>
        <AmountDisplay money={{ amountMinor: 123456 }} tone="neutral" />
        <AmountDisplay money={{ amountMinor: 123456, currency: "JPY" }} tone="neutral" />
      </>
    );

    expect(
      screen.getByText(
        new Intl.NumberFormat("es-MX", {
          style: "currency",
          currency: "MXN",
          currencyDisplay: "narrowSymbol"
        }).format(1234.56)
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        new Intl.NumberFormat("es-MX", {
          style: "currency",
          currency: "JPY",
          currencyDisplay: "narrowSymbol"
        }).format(123456)
      )
    ).toBeInTheDocument();
  });

  it("exposes accessible category and account labels", () => {
    renderWithProvider(
      <>
        <CategoryChip label="Groceries" icon={<LocalGroceryStoreRounded />} tone="expense" />
        <AccountBadge name="Main checking" type="checking" lastFour="4821" status="syncing" />
      </>
    );

    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Main checking, Checking ending in 4821, Syncing/)
    ).toBeInTheDocument();
  });

  it("renders recurring status and a localized next date", () => {
    renderWithProvider(
      <RecurringStatusBadge
        cadence="monthly"
        status="due-soon"
        nextOccurrence={new Date(2026, 8, 1)}
      />
    );

    expect(screen.getByLabelText(/Monthly, Due soon, next/)).toBeInTheDocument();
  });

  it("calls interactive transaction rows and respects disabled state", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = renderWithProvider(
      <TransactionRow
        merchant="La Comer"
        occurredAt={new Date(2026, 7, 23)}
        money={{ amountMinor: -8620 }}
        tone="expense"
        onClick={onClick}
      />
    );

    await user.click(screen.getByRole("button", { name: /La Comer, Posted/ }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <SpendSenseProvider locale="es-MX" currency="MXN" defaultMode="light">
        <TransactionRow
          merchant="La Comer"
          occurredAt={new Date(2026, 7, 23)}
          money={{ amountMinor: -8620 }}
          tone="expense"
          onClick={onClick}
          disabled
        />
      </SpendSenseProvider>
    );

    const disabledRow = screen.getByRole("button", { name: /La Comer, Posted/ });
    expect(disabledRow).toBeDisabled();
    fireEvent.click(disabledRow);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders stat card loading and disabled states", () => {
    renderWithProvider(
      <StatCard
        title="Available this month"
        value={<AmountDisplay money={{ amountMinor: 245000 }} />}
        loading
        disabled
        onClick={vi.fn()}
      />
    );

    expect(screen.getByLabelText("Loading Available this month")).toBeInTheDocument();
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
