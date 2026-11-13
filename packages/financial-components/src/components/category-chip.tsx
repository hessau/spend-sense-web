"use client";

import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import type { ChipProps } from "@mui/material/Chip";
import type { ReactElement } from "react";
import { getFinancialColor } from "../theme/palette";

export type CategoryTone =
  | "brand"
  | "income"
  | "expense"
  | "transfer"
  | "neutral";

export type CategoryChipProps = Omit<
  ChipProps,
  "color" | "icon" | "label" | "size"
> & {
  label: string;
  icon?: ReactElement;
  tone?: CategoryTone;
  compact?: boolean;
  selected?: boolean;
  loading?: boolean;
};

export function CategoryChip({
  label,
  icon,
  tone = "neutral",
  compact = false,
  selected = false,
  loading = false,
  sx,
  ...chipProps
}: CategoryChipProps) {
  if (loading) {
    return <Skeleton aria-label="Loading category" width={92} height={compact ? 24 : 32} />;
  }

  return (
    <Chip
      label={label}
      icon={icon}
      size="small"
      aria-pressed={chipProps.onClick ? selected : undefined}
      {...chipProps}
      sx={[
        (theme) => {
          const color =
            tone === "brand"
              ? theme.vars?.palette.primary.main ?? theme.palette.primary.main
              : getFinancialColor(theme, tone);

          return {
            height: compact ? 24 : 32,
            color,
            borderColor: `color-mix(in srgb, ${color} ${selected ? 70 : 30}%, transparent)`,
            backgroundColor: `color-mix(in srgb, ${color} ${selected ? 20 : 10}%, transparent)`,
            "& .MuiChip-icon": { color },
            "&:hover": {
              backgroundColor: `color-mix(in srgb, ${color} ${selected ? 28 : 16}%, transparent)`
            }
          };
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
    />
  );
}
