import type { ThemeMode } from "@spendsense/design-tokens";
import type { ReactNode } from "react";

export type Money = {
  amountMinor: number;
  currency?: string;
};

export type FinancialTone =
  | "auto"
  | "income"
  | "expense"
  | "transfer"
  | "neutral";

export type SpendSenseProviderProps = {
  locale: string;
  currency: string;
  defaultMode?: ThemeMode;
  children: ReactNode;
};
