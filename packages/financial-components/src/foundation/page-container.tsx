"use client";

import Box from "@mui/material/Box";
import type { BoxProps } from "@mui/material/Box";
import type { ContentWidth } from "@spendsense/design-tokens";

export type PageContainerProps = Omit<BoxProps, "maxWidth"> & {
  variant?: ContentWidth;
};

const maxWidths: Record<ContentWidth, number> = {
  reading: 680,
  focused: 720,
  standard: 1280,
  wide: 1440
};

export function PageContainer({ variant = "standard", sx, ...props }: PageContainerProps) {
  return (
    <Box
      {...props}
      sx={[
        {
          width: "100%",
          maxWidth: maxWidths[variant],
          mx: "auto",
          px: { xs: 4, sm: 6, md: 8, lg: 10, xl: 12 }
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
    />
  );
}
