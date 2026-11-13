"use client";

import EventRepeatRounded from "@mui/icons-material/EventRepeatRounded";
import PauseCircleOutlineRounded from "@mui/icons-material/PauseCircleOutlineRounded";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import type { ChipProps } from "@mui/material/Chip";
import { useFinancialFormatting } from "../financial-context";

export type RecurringCadence =
  | "weekly"
  | "biweekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "custom";

export type RecurringStatus = "active" | "due-soon" | "overdue" | "paused";

export type RecurringStatusBadgeProps = Omit<
  ChipProps,
  "color" | "icon" | "label" | "size"
> & {
  cadence: RecurringCadence;
  status?: RecurringStatus;
  nextOccurrence?: Date;
  customCadenceLabel?: string;
  compact?: boolean;
  loading?: boolean;
};

const cadenceLabels: Record<RecurringCadence, string> = {
  weekly: "Weekly",
  biweekly: "Every two weeks",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  custom: "Recurring"
};

const statusLabels: Record<RecurringStatus, string> = {
  active: "Active",
  "due-soon": "Due soon",
  overdue: "Overdue",
  paused: "Paused"
};

export function RecurringStatusBadge({
  cadence,
  status = "active",
  nextOccurrence,
  customCadenceLabel,
  compact = false,
  loading = false,
  sx,
  ...chipProps
}: RecurringStatusBadgeProps) {
  const { locale } = useFinancialFormatting();

  if (loading) {
    return <Skeleton aria-label="Loading recurring status" width={112} height={compact ? 24 : 32} />;
  }

  if (cadence === "custom" && !customCadenceLabel) {
    throw new Error("RecurringStatusBadge requires customCadenceLabel when cadence is custom.");
  }

  if (nextOccurrence && Number.isNaN(nextOccurrence.getTime())) {
    throw new RangeError("RecurringStatusBadge received an invalid nextOccurrence date.");
  }

  const cadenceLabel = cadence === "custom" ? customCadenceLabel : cadenceLabels[cadence];
  const dateLabel = nextOccurrence
    ? new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(nextOccurrence)
    : null;
  const label = compact
    ? statusLabels[status]
    : [cadenceLabel, dateLabel ? `next ${dateLabel}` : status !== "active" ? statusLabels[status] : null]
        .filter(Boolean)
        .join(" · ");

  return (
    <Chip
      icon={status === "paused" ? <PauseCircleOutlineRounded /> : <EventRepeatRounded />}
      label={label}
      size="small"
      aria-label={`${cadenceLabel}, ${statusLabels[status]}${dateLabel ? `, next ${dateLabel}` : ""}`}
      {...chipProps}
      sx={[
        (theme) => {
          const palette = theme.vars?.palette ?? theme.palette;
          const color =
            status === "active"
              ? palette.success.main
              : status === "due-soon"
                ? palette.warning.main
                : status === "overdue"
                  ? palette.error.main
                  : palette.text.secondary;

          return {
            height: compact ? 24 : 32,
            color,
            backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)`,
            borderColor: `color-mix(in srgb, ${color} 30%, transparent)`,
            "& .MuiChip-icon": { color }
          };
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
      variant="outlined"
    />
  );
}
