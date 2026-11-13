"use client";

import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import type { TypographyProps } from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import { useMemo } from "react";
import { useFinancialFormatting } from "../financial-context";
import { getFinancialColor, resolveFinancialTone } from "../theme/palette";
import type { FinancialTone, Money } from "../types";
import { formatMoney } from "../utils/money";

export type AmountDisplaySize = "small" | "medium" | "large";

export type AmountDisplayProps = Omit<
  TypographyProps,
  "children" | "color"
> & {
  money: Money;
  tone?: FinancialTone;
  size?: AmountDisplaySize;
  signDisplay?: Intl.NumberFormatOptions["signDisplay"];
  loading?: boolean;
};

const sizeStyles: Record<AmountDisplaySize, SxProps<Theme>> = {
  small: { typography: "body2" },
  medium: { typography: "body1" },
  large: { typography: "h5" }
};

export function AmountDisplay({
  money,
  tone = "auto",
  size = "medium",
  signDisplay = "auto",
  loading = false,
  sx,
  ...typographyProps
}: AmountDisplayProps) {
  const { locale, currency } = useFinancialFormatting();
  const resolvedTone = resolveFinancialTone(tone, money.amountMinor);
  const formattedAmount = useMemo(
    () => formatMoney(money, locale, currency, { signDisplay }),
    [currency, locale, money, signDisplay]
  );

  if (loading) {
    return (
      <Skeleton
        component="span"
        aria-label="Loading amount"
        width={size === "large" ? 144 : 96}
        sx={{ display: "inline-block" }}
      />
    );
  }

  const customSx = Array.isArray(sx) ? sx : sx ? [sx] : [];

  return (
    <Typography
      component="span"
      aria-label={formattedAmount}
      {...typographyProps}
      sx={[
        {
          color: (theme) => getFinancialColor(theme, resolvedTone),
          fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap"
        },
        sizeStyles[size],
        ...customSx
      ]}
    >
      {formattedAmount}
    </Typography>
  );
}
