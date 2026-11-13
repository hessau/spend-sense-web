"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TrendingDownRounded from "@mui/icons-material/TrendingDownRounded";
import TrendingFlatRounded from "@mui/icons-material/TrendingFlatRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import type { CardProps } from "@mui/material/Card";
import type { MouseEventHandler, ReactNode } from "react";

export type StatTrend = {
  value: string;
  label: string;
  direction: "up" | "down" | "flat";
  sentiment?: "positive" | "negative" | "neutral";
};

export type StatCardProps = Omit<CardProps, "children" | "onClick"> & {
  title: string;
  value: ReactNode;
  supportingText?: string;
  trend?: StatTrend;
  icon?: ReactNode;
  action?: ReactNode;
  loading?: boolean;
  compact?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
};

const trendIcons = {
  up: TrendingUpRounded,
  down: TrendingDownRounded,
  flat: TrendingFlatRounded
};

export function StatCard({
  title,
  value,
  supportingText,
  trend,
  icon,
  action,
  loading = false,
  compact = false,
  selected = false,
  disabled = false,
  onClick,
  sx,
  ...cardProps
}: StatCardProps) {
  const TrendIcon = trend ? trendIcons[trend.direction] : null;

  const content = (
    <CardContent sx={{ p: compact ? 2 : 3, "&:last-child": { pb: compact ? 2 : 3 } }}>
      <Stack spacing={compact ? 1.5 : 2}>
        <Stack
          direction="row"
          spacing={2}
          sx={{ alignItems: "flex-start", justifyContent: "space-between" }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
            {icon ? (
              <Box sx={{ color: "primary.main", display: "grid", placeItems: "center" }}>
                {icon}
              </Box>
            ) : null}
            <Typography variant="body2" color="text.secondary" noWrap sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
          </Stack>
          {action}
        </Stack>

        {loading ? (
          <>
            <Skeleton aria-label={`Loading ${title}`} width="60%" height={compact ? 30 : 42} />
            <Skeleton width="42%" />
          </>
        ) : (
          <>
            <Box>{value}</Box>
            {supportingText || trend ? (
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: "center", flexWrap: "wrap" }}
              >
                {trend && TrendIcon ? (
                  <Stack
                    direction="row"
                    spacing={0.5}
                    aria-label={`${trend.value} ${trend.label}`}
                    sx={{
                      alignItems: "center",
                      color:
                        trend.sentiment === "positive"
                          ? "success.main"
                          : trend.sentiment === "negative"
                            ? "error.main"
                            : "text.secondary"
                    }}
                  >
                    <TrendIcon fontSize="small" />
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                      {trend.value}
                    </Typography>
                  </Stack>
                ) : null}
                {supportingText ? (
                  <Typography variant="caption" color="text.secondary">
                    {supportingText}
                  </Typography>
                ) : null}
              </Stack>
            ) : null}
          </>
        )}
      </Stack>
    </CardContent>
  );

  return (
    <Card
      {...cardProps}
      aria-busy={loading || undefined}
      sx={[
        (theme) => ({
          borderColor: selected
            ? theme.vars?.palette.primary.main ?? theme.palette.primary.main
            : theme.vars?.palette.divider ?? theme.palette.divider,
          borderWidth: selected ? 2 : 1,
          opacity: disabled ? 0.6 : 1,
          transition: theme.transitions.create(["border-color", "box-shadow", "transform"]),
          ...(onClick && !disabled
            ? {
                "&:hover": {
                  borderColor: theme.vars?.palette.primary.main ?? theme.palette.primary.main,
                  boxShadow: theme.shadows[2],
                  transform: "translateY(-1px)"
                }
              }
            : {})
        }),
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
    >
      {onClick ? (
        <CardActionArea disabled={disabled || loading} onClick={onClick}>
          {content}
        </CardActionArea>
      ) : (
        content
      )}
    </Card>
  );
}
