"use client";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  Stepper,
  Step,
  StepLabel,
  TextField,
  Typography,
  type TextFieldProps,
} from "@mui/material";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "../../lib/api/client";
import { refreshEvent, type FinancialResource } from "../../lib/financial-refresh";
export function ErrorNotice({ error }: { error: unknown }) {
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) notice.current?.focus();
  }, [error]);
  if (!error) return null;
  const e =
    error instanceof Error
      ? error
      : new Error("Something went wrong. Please try again.");
  return (
    <Alert ref={notice} severity="error" role="alert" tabIndex={-1}>
      <Stack spacing={1}>
        <span>{e.message}</span>
        {e instanceof ApiError ? (
          <>
            {Object.entries(e.fieldErrors).map(([key, messages]) => (
              <span key={key}>
                {key.replaceAll("_", " ")}: {messages.join(" ")}
              </span>
            ))}
            {e.requestId ? (
              <Typography variant="caption">
                Request reference: {e.requestId}
              </Typography>
            ) : null}
            {e.status === 401 ? (
              <Button href="/auth/login">Log in again</Button>
            ) : null}
          </>
        ) : null}
      </Stack>
    </Alert>
  );
}
export function Loading() {
  return (
    <Stack
      role="status"
      direction="row"
      spacing={2}
      sx={{ alignItems: "center" }}
    >
      <CircularProgress size={24} />
      <span>Loading your financial information…</span>
    </Stack>
  );
}
const FieldErrors = createContext<Record<string, string[]>>({});
export function Field(props: TextFieldProps) {
  const errors = useContext(FieldErrors);
  const messages =
    props.name === "date"
      ? errors.transaction_date || errors.transfer_date
      : props.name
        ? errors[props.name]
        : undefined;
  return (
    <TextField
      {...props}
      error={props.error || !!messages?.length}
      helperText={messages?.join(" ") || props.helperText}
    />
  );
}
export function Validation({
  error,
  children,
}: {
  error: unknown;
  children: ReactNode;
}) {
  return (
    <FieldErrors.Provider
      value={error instanceof ApiError ? error.fieldErrors : {}}
    >
      {children}
    </FieldErrors.Provider>
  );
}
export function Panel({
  children,
  error,
}: {
  children: ReactNode;
  error?: unknown;
}) {
  return (
    <FieldErrors.Provider
      value={error instanceof ApiError ? error.fieldErrors : {}}
    >
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 3 },
          minWidth: 0,
          "& .MuiTypography-root": { overflowWrap: "anywhere" },
        }}
      >
        {children}
      </Paper>
    </FieldErrors.Provider>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <Panel>
      <Typography color="text.secondary">{children}</Typography>
    </Panel>
  );
}
export function Select({
  label,
  value,
  onChange,
  options,
  required,
  disabled,
  all = "All",
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  options: Array<{ id: string | number; name: string; disabled?: boolean }>;
  required?: boolean;
  disabled?: boolean;
  all?: string;
}) {
  const names: Record<string, string> = {
    Account: "account_id",
    Currency: "currency_id",
    Category: "category_id",
    Type: "type",
    "Transaction type": "type",
    "Adjustment direction": "adjustment_direction",
    "Source account": "source_account_id",
    "Source currency": "source_currency_id",
    "Destination account": "destination_account_id",
    "Destination currency": "destination_currency_id",
  };
  return (
    <Field
      select
      fullWidth
      label={label}
      name={names[label]}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      disabled={disabled}
    >
      {!required ? <MenuItem value="">{all}</MenuItem> : null}
      {options.map((o) => (
        <MenuItem key={o.id} value={o.id} disabled={o.disabled}>
          {o.name}
        </MenuItem>
      ))}
    </Field>
  );
}
export function useResource<T>(
  load: () => Promise<T>,
  dependencies: unknown[],
  resources: readonly FinancialResource[] = [],
  keepDuringRefresh = false,
) {
  const [revision, revise] = useState(0);
  const resourceKey = JSON.stringify(resources);
  const dependencyKey = JSON.stringify(dependencies);
  const key = JSON.stringify([...dependencies, revision]);
  const [result, setResult] = useState<{
    key: string;
    dependencyKey: string;
    value?: T;
    error?: unknown;
  }>();
  useEffect(() => {
    let live = true;
    load()
      .then((value) => {
        if (live) setResult({ key, dependencyKey, value });
      })
      .catch((error) => {
        if (live) setResult((previous) => ({ key, dependencyKey, error, value: keepDuringRefresh && previous?.dependencyKey === dependencyKey ? previous.value : undefined }));
      });
    return () => {
      live = false;
    };
    // The serialized key includes every declared request dependency and revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const reload = useCallback(() => revise((v) => v + 1), []);
  useEffect(() => {
    const subscriptions = JSON.parse(resourceKey) as FinancialResource[];
    const refresh = (event: Event) => {
      const changed = (event as CustomEvent<FinancialResource[]>).detail;
      if (subscriptions.some((resource) => changed.includes(resource))) reload();
    };
    window.addEventListener(refreshEvent, refresh);
    return () => window.removeEventListener(refreshEvent, refresh);
  }, [resourceKey, reload]);
  return {
    value: result?.key === key || (keepDuringRefresh && result?.dependencyKey === dependencyKey) ? result?.value : undefined,
    error: result?.key === key ? result.error : undefined,
    stale: !!result?.value && (result.key !== key || !!result.error),
    reload,
  };
}
export function ResourceState({
  error,
  reload,
}: {
  error: unknown;
  reload: () => void;
}) {
  return error ? (
    <Box>
      <ErrorNotice error={error} />
      <Button onClick={reload}>Try again</Button>
    </Box>
  ) : (
    <Loading />
  );
}

export function OnboardingProgress({ step }: { step: number }) {
  return (
    <Stepper
      activeStep={step}
      alternativeLabel
      aria-label="Setup progress"
      sx={{ mb: 3 }}
    >
      {["Your profile", "First account", "Ready"].map((label) => (
        <Step key={label}>
          <StepLabel>{label}</StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}
