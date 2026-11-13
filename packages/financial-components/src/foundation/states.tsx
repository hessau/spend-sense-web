"use client";

import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import type { ReactNode } from "react";
import { SpendSenseCard } from "./ui-primitives";

export type StateAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

type FeedbackStateProps = {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode | StateAction;
};

function renderAction(action?: ReactNode | StateAction) {
  if (!action) {
    return null;
  }

  if (typeof action !== "object" || action === null || !("label" in action)) {
    return action;
  }

  const stateAction = action as StateAction;
  return (
    <Button
      component={stateAction.href ? "a" : "button"}
      href={stateAction.href}
      onClick={stateAction.onClick}
      variant="contained"
    >
      {stateAction.label}
    </Button>
  );
}

function FeedbackState({ title, description, icon, action }: FeedbackStateProps) {
  return (
    <SpendSenseCard sx={{ p: { xs: 3, sm: 4 }, textAlign: "center" }}>
      <Stack spacing={2} sx={{ alignItems: "center" }}>
        {icon ? <Stack sx={{ color: "primary.main" }}>{icon}</Stack> : null}
        <Typography component="h2" variant="h6">
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 560 }}>
          {description}
        </Typography>
        {renderAction(action)}
      </Stack>
    </SpendSenseCard>
  );
}

export type LoadingStateProps = {
  label?: string;
};

export function LoadingState({ label = "Loading your information" }: LoadingStateProps) {
  return (
    <Stack
      role="status"
      aria-label={label}
      aria-live="polite"
      spacing={2}
      sx={{ alignItems: "center", justifyContent: "center", minHeight: 180, p: 3 }}
    >
      <CircularProgress aria-hidden="true" size={28} />
      <Typography color="text.secondary">{label}</Typography>
    </Stack>
  );
}

export type EmptyStateProps = FeedbackStateProps;

export function EmptyState(props: EmptyStateProps) {
  return <FeedbackState icon={<InfoOutlined fontSize="large" />} {...props} />;
}

export type ErrorStateProps = FeedbackStateProps & {
  retry?: () => void;
};

export function ErrorState({ retry, action, ...props }: ErrorStateProps) {
  return (
    <Stack role="alert" aria-live="assertive">
      <FeedbackState
        icon={<ErrorOutlineRounded fontSize="large" />}
        action={action ?? (retry ? { label: "Try again", onClick: retry } : undefined)}
        {...props}
      />
    </Stack>
  );
}

export type NotFoundStateProps = Partial<FeedbackStateProps>;

export function NotFoundState({
  title = "We couldn’t find that page",
  description = "The page may have moved or the link may be out of date. Return to SpendSense and continue from there.",
  action = { label: "Go to dashboard", href: "/dashboard" }
}: NotFoundStateProps) {
  return <FeedbackState icon={<InfoOutlined fontSize="large" />} title={title} description={description} action={action} />;
}

export type UnauthorizedStateProps = Partial<FeedbackStateProps>;

export function UnauthorizedState({
  title = "You need access to continue",
  description = "Sign in with an account that has access to this SpendSense workspace.",
  action
}: UnauthorizedStateProps) {
  return <FeedbackState icon={<LockOutlined fontSize="large" />} title={title} description={description} action={action} />;
}
