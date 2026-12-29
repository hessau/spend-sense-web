"use client";
import { useRef, useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { data } from "../../../lib/api/browser";
import { hasUnknownOutcome, operationStorageKey, readOperation, retainOperation, retryLeavesOutcomeUnknown, objectPayload, type PendingOperation } from "../../../lib/financial-operations";
import { useFinance } from "../workspace";
import { ErrorNotice, useResource } from "../shared";
import { ApiError } from "../../../lib/api/client";
import { refreshFinancialResources } from "../../../lib/financial-refresh";
import { limitChange, sameLimit, type LimitChange } from "../../../lib/financial-operations";
import type { CardSettings } from "../../../lib/credit-cards/models";

// PATCH has a version precondition, not a durable replay receipt. Recover by
// reading the current value before offering an explicit resubmission or review.
export function useLimitChange(accountId: number, onSuccess: () => void) {
  const { userId } = useFinance();
  const storageKey = operationStorageKey(userId, `card-settings:${accountId}`);
  const path = `accounts/${accountId}/credit-card-settings`;
  const recovery = useResource(async () => ({ pending: readOperation(storageKey, limitChange) }), [storageKey]);
  const [pending, setPending] = useState<PendingOperation<LimitChange>>();
  const [review, setReview] = useState<CardSettings>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>();
  const lock = useRef(false);
  const original = pending || recovery.value?.pending;
  function finish() {
    setSaved(true);
    setPending(undefined);
    try { sessionStorage.removeItem(storageKey); }
    catch { setError(new Error("The limit is confirmed, but recovery storage could not be cleared. Refresh to reconcile it.")); }
    try { onSuccess(); }
    catch { setError(new Error("The limit is confirmed. Reload to refresh the view.")); }
  }
  async function check() {
    if (!original || lock.current || saved) return;
    lock.current = true; setBusy(true); setError(undefined); setReview(undefined);
    try {
      const current = await data<CardSettings>(path);
      if (!limitChange({ credit_limit: current.credit_limit, expected_version: current.version })) throw new Error("The current settings could not be verified.");
      if (sameLimit(current.credit_limit, original.payload.credit_limit)) finish();
      else setReview(current);
    } catch (err) { setError(err); }
    finally { lock.current = false; setBusy(false); }
  }
  async function submit(payload: LimitChange) {
    if (lock.current || saved || !recovery.value) return;
    if (original && (!review || review.version !== original.payload.expected_version || JSON.stringify(payload) !== JSON.stringify(original.payload))) return;
    lock.current = true; setBusy(true); setError(undefined); setReview(undefined);
    const operation = original || { key: crypto.randomUUID(), payload };
    try { retainOperation(storageKey, operation); }
    catch {
      setError(new Error("Recovery information could not be stored. No request was sent."));
      lock.current = false; setBusy(false); return;
    }
    setPending(operation);
    try {
      const result = await data<CardSettings>(path, { method: "PATCH", json: operation.payload });
      if (!sameLimit(result.credit_limit, operation.payload.credit_limit) || !limitChange({ credit_limit: result.credit_limit, expected_version: result.version })) throw new Error("The settings result could not be verified. Check the current limit.");
      finish();
    } catch (err) {
      if (!original && !hasUnknownOutcome(err)) {
        try { sessionStorage.removeItem(storageKey); setPending(undefined); recovery.reload(); }
        catch { /* Retain the original and reconcile before another edit. */ }
      }
      setError(err);
    } finally { lock.current = false; setBusy(false); }
  }
  return {
    ready: !!recovery.value, locked: busy || saved || !!original, submit,
    notice: <Stack spacing={2}>
      <ErrorNotice error={error || recovery.error} />
      {saved ? <Alert severity="success">The current credit limit matches the requested value.</Alert> : null}
      {original && !saved ? <Alert severity="warning">
        <Stack spacing={1}>
          <Typography>A limit change needs reconciliation. Check current settings before submitting anything else.</Typography>
          <Typography>Requested limit: {original.payload.credit_limit ?? "No limit"} · Reviewed version {original.payload.expected_version}</Typography>
          <Button disabled={busy} onClick={() => void check()}>Check current limit</Button>
          {review?.version === original.payload.expected_version ? <>
            <Typography>The reviewed version is unchanged. Review the retained value above before resubmitting.</Typography>
            <Button disabled={busy} onClick={() => void submit(original.payload)}>Resubmit reviewed limit change</Button>
          </> : null}
          {review && review.version > original.payload.expected_version ? <>
            <Typography>The limit changed to {review.credit_limit ?? "No limit"} at version {review.version}. Your original version can no longer overwrite it.</Typography>
            <Button disabled={busy} onClick={() => {
              try { sessionStorage.removeItem(storageKey); setPending(undefined); recovery.reload(); setReview(undefined); onSuccess(); }
              catch (err) { setError(err); }
            }}>Keep current settings</Button>
          </> : null}
        </Stack>
      </Alert> : null}
    </Stack>,
  };
}

export function useCardOperation<T extends Record<string, unknown>, R>({ scope, path, method = "POST", onSuccess, reusable = false, refusalSettles = false }: {
  scope: string; path: string; method?: "POST" | "PATCH"; onSuccess: (result: R) => void; reusable?: boolean;
  /** The API looks up the original before it checks anything else, so refusing a retry proves that nothing was saved. */
  refusalSettles?: boolean;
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
      if (original && refusalSettles ? retryLeavesOutcomeUnknown(err) : original || hasUnknownOutcome(err)) {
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
