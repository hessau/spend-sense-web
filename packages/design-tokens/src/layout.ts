export const layoutBreakpoints = {
  xs: 0,
  sm: 600,
  md: 900,
  lg: 1200,
  xl: 1536
} as const;

export const layoutGutters = {
  xs: 16,
  sm: 24,
  md: 32,
  lg: 40,
  xl: 48
} as const;

export const layoutColumns = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 12,
  xl: 12
} as const;

export const layoutGaps = {
  xs: 16,
  sm: 24,
  md: 24,
  lg: 32,
  xl: 32
} as const;

export const contentWidths = {
  reading: 680,
  focused: 720,
  standard: 1280,
  wide: 1440
} as const;

export type LayoutBreakpoint = keyof typeof layoutBreakpoints;
export type ContentWidth = keyof typeof contentWidths;
