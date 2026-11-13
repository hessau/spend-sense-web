import type { ThemeColorTokens } from "./types";

export const lightColors = {
  brand: {
    primary: "#4D7C0F",
    secondary: "#84CC16",
    primaryHover: "#3F6212",
    onPrimary: "#FFFFFF"
  },
  surface: {
    base: "#FFFBEB",
    raised: "#FFFFFF",
    sunken: "#F5F5F4"
  },
  text: {
    primary: "#1C1917",
    secondary: "#57534E",
    tertiary: "#78716C",
    inverse: "#FFFFFF"
  },
  border: {
    default: "#D6D3D1",
    strong: "#A8A29E"
  },
  finance: {
    income: "#15803D",
    expense: "#C2410C",
    transfer: "#0369A1",
    neutral: "#57534E"
  },
  status: {
    success: "#15803D",
    warning: "#A16207",
    danger: "#B91C1C",
    info: "#0369A1"
  }
} as const satisfies ThemeColorTokens;

export const darkColors = {
  brand: {
    primary: "#A3E635",
    secondary: "#65A30D",
    primaryHover: "#BEF264",
    onPrimary: "#101A15"
  },
  surface: {
    base: "#101A15",
    raised: "#17251C",
    sunken: "#0B120E"
  },
  text: {
    primary: "#F5F7F4",
    secondary: "#AEBBB1",
    tertiary: "#7F8E83",
    inverse: "#101A15"
  },
  border: {
    default: "#2B3A30",
    strong: "#415447"
  },
  finance: {
    income: "#86EFAC",
    expense: "#FDBA74",
    transfer: "#7DD3FC",
    neutral: "#AEBBB1"
  },
  status: {
    success: "#86EFAC",
    warning: "#FCD34D",
    danger: "#FDA4AF",
    info: "#93C5FD"
  }
} as const satisfies ThemeColorTokens;

export const financialColors = {
  light: lightColors.finance,
  dark: darkColors.finance
} as const;
