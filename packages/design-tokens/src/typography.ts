import type { TypeScaleToken } from "./types";

export const fontFamilies = {
  display: '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif',
  body: '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace'
} as const;

export const fontWeights = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700
} as const;

export const typeScale = {
  caption: { fontSize: 12, lineHeight: 16 },
  label: { fontSize: 14, lineHeight: 20 },
  body: { fontSize: 16, lineHeight: 24 },
  bodyLarge: { fontSize: 18, lineHeight: 28 },
  titleSmall: { fontSize: 20, lineHeight: 28 },
  titleMedium: { fontSize: 24, lineHeight: 32 },
  titleLarge: { fontSize: 30, lineHeight: 38 },
  displaySmall: { fontSize: 38, lineHeight: 46 },
  display: { fontSize: 48, lineHeight: 56 }
} as const satisfies Record<string, TypeScaleToken>;
