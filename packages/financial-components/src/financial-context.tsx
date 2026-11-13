"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";
import { validateLocaleAndCurrency } from "./utils/money";

export type FinancialFormattingConfig = {
  locale: string;
  currency: string;
};

const FinancialFormattingContext = createContext<FinancialFormattingConfig | null>(null);

export type FinancialFormattingProviderProps = FinancialFormattingConfig & {
  children: ReactNode;
};

export function FinancialFormattingProvider({
  locale,
  currency,
  children
}: FinancialFormattingProviderProps) {
  const value = useMemo(
    () => validateLocaleAndCurrency(locale, currency),
    [currency, locale]
  );

  return (
    <FinancialFormattingContext.Provider value={value}>
      {children}
    </FinancialFormattingContext.Provider>
  );
}

export function useFinancialFormatting(): FinancialFormattingConfig {
  const context = useContext(FinancialFormattingContext);

  if (!context) {
    throw new Error(
      "SpendSense financial components must be rendered inside SpendSenseProvider."
    );
  }

  return context;
}
