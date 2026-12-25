import { ApiError } from "./api/client";

export type PendingOperation<T> = { key: string; payload: T };

export function operationStorageKey(userId: number, scope: string) {
  return `spendsense:operation:${userId}:${scope}`;
}
export function readOperation<T>(key: string, validate: (value: unknown) => value is T): PendingOperation<T> | undefined {
  const raw = sessionStorage.getItem(key);
  if (!raw) return undefined;
  const value = JSON.parse(raw) as Partial<PendingOperation<unknown>>;
  if (!value || typeof value.key !== "string" || !value.key || !validate(value.payload))
    throw new Error("Stored operation could not be read. Resolve the original operation before starting another.");
  return { key: value.key, payload: value.payload };
}
export function retainOperation<T>(storageKey: string, pending: PendingOperation<T>) {
  // Must succeed before the network write; inability to persist must not turn
  // an untracked request into a duplicate on a later retry.
  sessionStorage.setItem(storageKey, JSON.stringify(pending));
}
export function hasUnknownOutcome(error: unknown) {
  // Only documented client rejection statuses establish no committed mutation.
  // Transport errors, 5xx, unreadable responses and unexpected exceptions do not.
  return !(error instanceof ApiError && error.code !== "idempotency_conflict" && [400, 401, 403, 404, 409, 422].includes(error.status));
}
/** For a retry of a request whose first outcome is unknown. */
export function retryLeavesOutcomeUnknown(error: unknown) {
  // The API looks up the original request before it checks anything else, so most rejections of a
  // retry prove that nothing was saved. These stop earlier and say nothing about the original.
  return hasUnknownOutcome(error) ||
    (error instanceof ApiError && ([401, 403].includes(error.status) || error.code === "concurrent_change"));
}
export function objectPayload(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export type LimitChange = { credit_limit: string | null; expected_version: number };
export function limitChange(value: unknown): value is LimitChange {
  return objectPayload(value) && Number.isSafeInteger(value.expected_version) && Number(value.expected_version) > 0 &&
    (value.credit_limit === null || (typeof value.credit_limit === "string" && /^\d+(\.\d+)?$/.test(value.credit_limit)));
}
export function sameLimit(a: string | null, b: string | null) {
  if (a === null || b === null) return a === b;
  const normalized = (s: string) => {
    const [whole = "0", fraction = ""] = s.split(".");
    return `${whole.replace(/^0+(?=\d)/, "")}.${fraction.replace(/0+$/, "")}`;
  };
  return normalized(a) === normalized(b);
}
