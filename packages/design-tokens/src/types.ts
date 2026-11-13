export type ThemeMode = "light" | "dark" | "system";

export type BrandColorTokens = {
  primary: string;
  secondary: string;
  primaryHover: string;
  onPrimary: string;
};

export type SurfaceColorTokens = {
  base: string;
  raised: string;
  sunken: string;
};

export type TextColorTokens = {
  primary: string;
  secondary: string;
  tertiary: string;
  inverse: string;
};

export type BorderColorTokens = {
  default: string;
  strong: string;
};

export type FinancialColorTokens = {
  income: string;
  expense: string;
  transfer: string;
  neutral: string;
};

export type StatusColorTokens = {
  success: string;
  warning: string;
  danger: string;
  info: string;
};

export type ThemeColorTokens = {
  brand: BrandColorTokens;
  surface: SurfaceColorTokens;
  text: TextColorTokens;
  border: BorderColorTokens;
  finance: FinancialColorTokens;
  status: StatusColorTokens;
};

export type TypeScaleToken = {
  fontSize: number;
  lineHeight: number;
};
