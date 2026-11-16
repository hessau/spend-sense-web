"use client";
import { useRef, useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { data } from "../../../lib/api/browser";
import { hasUnknownOutcome, operationStorageKey, readOperation, retainOperation, objectPayload, type PendingOperation } from "../../../lib/financial-operations";
import { useFinance } from "../workspace";
import { ErrorNotice, useResource } from "../shared";
import { ApiError } from "../../../lib/api/client";
import { refreshFinancialResources } from "../../../lib/financial-refresh";

export function useCardOperation<T extends Record<string, unknown>, R>({ scope, path, method = "POST", onSuccess, reusable = false }: {
  scope: string; path: string; method?: "POST" | "PATCH"; onSuccess: (result: R) => void; reusable?: boolean;
}) {
  const { userId } = useFinance();
  const storageKey = operationStorageKey(userId, scope);
  const recovery = useResource(async () => ({ pending: readOperation<T>(storageKey, (value): value is T => objectPayload(value)) }), [storageKey]);
  const [pending, setPending] = useState<PendingOperation<T>>();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>();
  const recovered = recovery.value?.pending;
  const current = pending || recovered;
  async function submit(payload: T) {
    if (lock.current || saved || !recovery.value) return;
    const original = pending || recovered;
    if (original && JSON.stringify(original.payload) !== JSON.stringify(payload)) {
      setError(new Error("Resolve the original operation before changing its values."));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(undefined);
    const operation = original || { key: crypto.randomUUID(), payload };
    try {
      retainOperation(storageKey, operation);
    }
    catch {
      setError(new Error("Recovery information could not be stored. No request was sent. Enable tab storage and retry."));
      lock.current = false;
      setBusy(false);
      return;
    }
    setPending(operation);
    let result: R;
    try {
      result = await data<R>(path, { method, json: operation.payload, headers: { "Idempotency-Key": operation.key } });
      if (!objectPayload(result)) throw new ApiError(0, { code: "invalid_response", message: "The operation result could not be read." });
    } catch (err) {
      if (original || hasUnknownOutcome(err)) {
        setUnknown(true);
        setError(new Error("The outcome is unknown. Balances may have changed. Retry the original operation with its saved values and key. Keep this tab open until it is resolved."));
      } else {
        setPending(undefined);
        setUnknown(false);
        try {
          sessionStorage.removeItem(storageKey);
          recovery.reload();
        }
        catch {
          setUnknown(true);
        }
        setError(err);
        if (err instanceof ApiError && err.status === 409) refreshFinancialResources(["cards", "statements", "plans", "allocations"]);
      }
      lock.current = false;
      setBusy(false);
      return;
    }
    // A refresh/navigation failure after this point must never suggest that a
    // confirmed successful write should be performed again.
    setSaved(true);
    setUnknown(false);
    setPending(undefined);
    try {
      sessionStorage.removeItem(storageKey);
    } catch { /* replay remains idempotent */ }
    setBusy(false);
    try {
      onSuccess(result);
      if (reusable) {
        recovery.reload();
        setSaved(false);
      }
    }
    catch {
      setError(new Error("Saved successfully. The view could not refresh; reload to see the current information."));
    }
    lock.current = false;
  }
  return {
    ready: !!recovery.value,
    busy,
    saved,
    error: error || recovery.error,
    locked: busy || saved || unknown || !!recovered || !!pending,
    pending: current,
    submit,
    notice: <Stack spacing={2}>
      <ErrorNotice error={error || recovery.error} />
      {saved ? <Alert severity="success">Saved successfully. Refreshing financial views…</Alert> : null}
      {current && !saved ? <Alert severity="warning">
        <Stack spacing={1}>
          <Typography>An original operation is awaiting reconciliation. Its saved values are retained in this tab.</Typography>
          <Button disabled={busy} onClick={() => void submit(current.payload)}>Retry original operation</Button>
        </Stack>
      </Alert> : null}
    </Stack>,
  };
}
