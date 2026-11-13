import type { FinancialTone } from "../types";
import type { Theme } from "@mui/material/styles";

export function resolveFinancialTone(
  tone: FinancialTone,
  amountMinor?: number
): Exclude<FinancialTone, "auto"> {
  if (tone !== "auto") {
    return tone;
  }

  if (amountMinor === undefined || amountMinor === 0) {
    return "neutral";
  }

  return amountMinor > 0 ? "income" : "expense";
}

export function getFinancialColor(
  theme: Theme,
  tone: Exclude<FinancialTone, "auto">
): string {
  return theme.vars?.palette.finance[tone] ?? theme.palette.finance[tone];
}
