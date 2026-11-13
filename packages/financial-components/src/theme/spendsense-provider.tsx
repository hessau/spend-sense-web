"use client";

import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { FinancialFormattingProvider } from "../financial-context";
import type { SpendSenseProviderProps } from "../types";
import { spendSenseTheme } from "./create-spendsense-theme";

export function SpendSenseProvider({
  locale,
  currency,
  defaultMode = "system",
  children
}: SpendSenseProviderProps) {
  return (
    <FinancialFormattingProvider locale={locale} currency={currency}>
      <ThemeProvider
        theme={spendSenseTheme}
        defaultMode={defaultMode}
        disableTransitionOnChange
      >
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </FinancialFormattingProvider>
  );
}

export function SpendSenseInitColorSchemeScript({
  defaultMode = "system"
}: Pick<SpendSenseProviderProps, "defaultMode">) {
  return (
    <InitColorSchemeScript
      attribute="class"
      defaultMode={defaultMode}
    />
  );
}
