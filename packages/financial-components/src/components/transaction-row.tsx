"use client";

import RepeatRounded from "@mui/icons-material/RepeatRounded";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ButtonBaseProps } from "@mui/material/ButtonBase";
import type { ReactElement, ReactNode } from "react";
import { useFinancialFormatting } from "../financial-context";
import type { FinancialTone, Money } from "../types";
import { AmountDisplay } from "./amount-display";
import { CategoryChip } from "./category-chip";

export type TransactionStatus = "posted" | "pending" | "failed";

export type TransactionRowProps = Omit<
  ButtonBaseProps,
  "children" | "color" | "onClick"
> & {
  merchant: string;
  description?: string;
  occurredAt: Date;
  money: Money;
  tone?: FinancialTone;
  category?: { label: string; icon?: ReactElement };
  accountLabel?: string;
  leadingIcon?: ReactNode;
  recurring?: boolean;
  status?: TransactionStatus;
  selected?: boolean;
  compact?: boolean;
  loading?: boolean;
  onClick?: ButtonBaseProps["onClick"];
};

const statusLabels: Record<TransactionStatus, string> = {
  posted: "Posted",
  pending: "Pending",
  failed: "Failed"
};

export function TransactionRow({
  merchant,
  description,
  occurredAt,
  money,
  tone = "auto",
  category,
  accountLabel,
  leadingIcon,
  recurring = false,
  status = "posted",
  selected = false,
  compact = false,
  loading = false,
  onClick,
  disabled = false,
  sx,
  ...buttonProps
}: TransactionRowProps) {
  const { locale } = useFinancialFormatting();

  if (Number.isNaN(occurredAt.getTime())) {
    throw new RangeError("TransactionRow received an invalid occurredAt date.");
  }

  const dateLabel = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: occurredAt.getFullYear() === new Date().getFullYear() ? undefined : "numeric"
  }).format(occurredAt);

  const content = loading ? (
    <>
      <Skeleton variant="circular" width={compact ? 32 : 40} height={compact ? 32 : 40} />
      <Stack spacing={0.5} sx={{ minWidth: 0 }}>
        <Skeleton width={150} />
        <Skeleton width={104} />
      </Stack>
      <Skeleton width={88} sx={{ justifySelf: "end" }} />
    </>
  ) : (
    <>
      <Box
        aria-hidden="true"
        sx={(theme) => {
          const palette = theme.vars?.palette ?? theme.palette;

          return {
            width: compact ? 32 : 40,
            height: compact ? 32 : 40,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            color: palette.primary.main,
            bgcolor: palette.background.default,
            border: `1px solid ${palette.divider}`
          };
        }}
      >
        {leadingIcon ?? merchant.charAt(0).toUpperCase()}
      </Box>

      <Stack spacing={0.5} sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
            {merchant}
          </Typography>
          {recurring ? <RepeatRounded aria-label="Recurring transaction" sx={{ fontSize: 16, color: "text.secondary" }} /> : null}
          {status !== "posted" ? (
            <Chip
              label={statusLabels[status]}
              size="small"
              color={status === "failed" ? "error" : "warning"}
              variant="outlined"
              sx={{ height: 22 }}
            />
          ) : null}
        </Stack>

        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: "center", flexWrap: "wrap" }}
        >
          <Typography variant="caption" color="text.secondary">
            {dateLabel}
          </Typography>
          {description ? (
            <Typography variant="caption" color="text.secondary" noWrap>
              {description}
            </Typography>
          ) : null}
          {accountLabel ? (
            <Typography variant="caption" color="text.secondary" noWrap>
              {accountLabel}
            </Typography>
          ) : null}
          {category ? (
            <CategoryChip label={category.label} icon={category.icon} compact />
          ) : null}
        </Stack>
      </Stack>

      <AmountDisplay
        money={money}
        tone={tone}
        size={compact ? "small" : "medium"}
        sx={{ justifySelf: "end", alignSelf: "center" }}
      />
    </>
  );

  const rowSx = [
    (theme: import("@mui/material/styles").Theme) => {
      const palette = theme.vars?.palette ?? theme.palette;

      return {
        width: "100%",
        display: "grid",
        gridTemplateColumns: `${compact ? 32 : 40}px minmax(0, 1fr) auto`,
        gap: compact ? 1.5 : 2,
        alignItems: "center",
        justifyContent: "stretch",
        p: compact ? 1.5 : 2,
        borderRadius: 1.4,
        border: `1px solid ${selected ? palette.primary.main : palette.divider}`,
        backgroundColor: selected
          ? `color-mix(in srgb, ${palette.primary.main} 8%, transparent)`
          : palette.background.paper,
        textAlign: "left",
        transition: theme.transitions.create(["background-color", "border-color"]),
        ...(onClick && !disabled
          ? {
              "&:hover": {
                borderColor: palette.primary.main,
                backgroundColor: `color-mix(in srgb, ${palette.primary.main} 5%, ${palette.background.paper})`
              }
            }
          : {})
      };
    },
    ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
  ];

  if (!onClick) {
    return (
      <Box aria-busy={loading || undefined} sx={rowSx}>
        {content}
      </Box>
    );
  }

  return (
    <ButtonBase
      {...buttonProps}
      disabled={disabled || loading}
      onClick={onClick}
      aria-label={`${merchant}, ${statusLabels[status]}`}
      aria-pressed={selected}
      sx={rowSx}
    >
      {content}
    </ButtonBase>
  );
}
