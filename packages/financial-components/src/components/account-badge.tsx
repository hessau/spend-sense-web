"use client";

import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import RequestQuoteRounded from "@mui/icons-material/RequestQuoteRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import ShowChartRounded from "@mui/icons-material/ShowChartRounded";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ChipProps } from "@mui/material/Chip";
import type { ReactElement } from "react";

export type AccountType =
  | "cash"
  | "checking"
  | "savings"
  | "credit"
  | "loan"
  | "investment";

export type AccountStatus = "active" | "syncing" | "disconnected";

export type AccountBadgeProps = Omit<
  ChipProps,
  "color" | "icon" | "label" | "size"
> & {
  name: string;
  type: AccountType;
  lastFour?: string;
  status?: AccountStatus;
  icon?: ReactElement;
  compact?: boolean;
  loading?: boolean;
};

const accountIcons: Record<AccountType, ReactElement> = {
  cash: <AccountBalanceWalletRounded />,
  checking: <AccountBalanceRounded />,
  savings: <SavingsRounded />,
  credit: <CreditCardRounded />,
  loan: <RequestQuoteRounded />,
  investment: <ShowChartRounded />
};

const accountTypeLabels: Record<AccountType, string> = {
  cash: "Cash",
  checking: "Checking",
  savings: "Savings",
  credit: "Credit card",
  loan: "Loan",
  investment: "Investment"
};

export function AccountBadge({
  name,
  type,
  lastFour,
  status = "active",
  icon,
  compact = false,
  loading = false,
  sx,
  ...chipProps
}: AccountBadgeProps) {
  if (loading) {
    return <Skeleton aria-label="Loading account" width={compact ? 116 : 164} height={compact ? 28 : 40} />;
  }

  const statusLabel = status === "active" ? "Connected" : status === "syncing" ? "Syncing" : "Disconnected";
  const details = lastFour ? `${accountTypeLabels[type]} ending in ${lastFour}` : accountTypeLabels[type];

  return (
    <Chip
      icon={icon ?? accountIcons[type]}
      label={
        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography component="span" variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {name}
          </Typography>
          {lastFour && !compact ? (
            <Typography component="span" variant="caption" color="text.secondary">
              •••• {lastFour}
            </Typography>
          ) : null}
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              bgcolor:
                status === "active"
                  ? "success.main"
                  : status === "syncing"
                    ? "info.main"
                    : "error.main"
            }}
          />
        </Stack>
      }
      size="small"
      aria-label={`${name}, ${details}, ${statusLabel}`}
      {...chipProps}
      sx={[
        {
          height: compact ? 28 : 40,
          maxWidth: "100%",
          bgcolor: "background.paper",
          borderColor: "divider",
          "& .MuiChip-icon": { color: "primary.main" }
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
      variant="outlined"
    />
  );
}
