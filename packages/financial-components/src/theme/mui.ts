import type {
  FinancialColorTokens,
  StatusColorTokens
} from "@spendsense/design-tokens";

declare module "@mui/material/styles" {
  interface Palette {
    finance: FinancialColorTokens;
    status: StatusColorTokens;
  }

  interface PaletteOptions {
    finance?: FinancialColorTokens;
    status?: StatusColorTokens;
  }
}

export {};
