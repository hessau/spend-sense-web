import { useRef, useState } from "react";
import { useFinance } from "../../../components/finance/workspace";
import {
  hasUnknownOutcome,
  objectPayload,
  operationStorageKey,
  readOperation,
  retainOperation,
  retryLeavesOutcomeUnknown,
  type PendingOperation,
} from "../../../lib/financial-operations";
import { isInputError } from "./explain";

const outcomeUnknown = () =>
  new Error("The response was lost, so this may already be saved. Retry the original request to find out. It cannot be saved twice.");

/**
 * Sends a request that must not be saved twice. The original stays in this tab until its result is
 * known, also when the page is loaded again. `finish` gets the error when the page is out of date.
 */
export function useCreate<T extends object>(
  scope: string,
  send: (payload: T, key: string) => Promise<unknown>,
  finish: (error?: unknown) => void,
) {
  const storageKey = operationStorageKey(useFinance().userId, scope);
  const [stored] = useState<{ pending?: PendingOperation<T>; error?: unknown }>(() => {
    try {
      return { pending: readOperation(storageKey, (value): value is T => objectPayload(value)) };
    } catch (error) {
      return { error };
    }
  });
  const [original, setOriginal] = useState(stored.pending);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(stored.pending ? outcomeUnknown() : stored.error);
  const lock = useRef(false);

  async function submit(payload: T) {
    if (lock.current || stored.error) return;
    const operation = original ?? { key: crypto.randomUUID(), payload };
    try {
      retainOperation(storageKey, operation);
    } catch {
      setError(new Error("This browser tab could not keep a copy for a safe retry. No request was sent."));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(undefined);
    let failure: unknown;
    try {
      await send(operation.payload, operation.key);
    } catch (err) {
      failure = err;
    }
    lock.current = false;
    setBusy(false);
    if (failure && (original ? retryLeavesOutcomeUnknown(failure) : hasUnknownOutcome(failure))) {
      setOriginal(operation);
      setError(outcomeUnknown());
      return;
    }
    sessionStorage.removeItem(storageKey);
    setOriginal(undefined);
    if (isInputError(failure)) setError(failure);
    else finish(failure);
  }

  return { submit, busy, error, clear: () => setError(undefined), /** Set while its outcome is unknown. */ original: original?.payload };
}
