import { Button, Stack } from "@mui/material";
import type { ReactNode } from "react";
import { ErrorNotice, Panel } from "../../../components/finance/shared";

/** A form that is locked, except for its button, while the original request's outcome is unknown. */
export function CreateForm({ request, action, stale, onSubmit, children }: {
  request: { busy: boolean; error: unknown; original?: object };
  action: string;
  /** The page is loading the current values. */
  stale: boolean;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const { busy, error, original } = request;
  return (
    <Panel error={error}>
      <Stack component="form" spacing={3} onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        <Stack component="fieldset" disabled={busy || !!original} spacing={3} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
          {children}
        </Stack>
        <ErrorNotice error={error} />
        <Button type="submit" variant="contained" disabled={busy || stale} sx={{ alignSelf: { sm: "flex-start" } }}>
          {busy ? "Saving…" : original ? "Retry original request" : action}
        </Button>
      </Stack>
    </Panel>
  );
}
