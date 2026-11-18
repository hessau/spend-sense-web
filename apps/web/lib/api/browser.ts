import { ApiError } from "./client";
import { isAuthenticationFailure, signOutForAuthenticationFailure } from "../auth/browser";
export async function request<T>(
  path: string,
  options: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...init } = options;
  let response: Response;
  try {
    response = await fetch(`/api/backend/${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
      body: json === undefined ? init.body : JSON.stringify(json),
    });
  } catch {
    throw new ApiError(0, {
      code: "network_error",
      message: "The response was lost. Please try again.",
    });
  }
  let payload;
  try {
    payload = response.status === 204 ? null : await response.json();
  } catch {
    if (response.status === 401) signOutForAuthenticationFailure();
    throw new ApiError(response.ok ? 0 : response.status, {
      code: "invalid_response",
      message:
        "The API response could not be read. The request outcome may be unknown.",
    });
  }
  if (!response.ok) {
    const error = payload?.error || {};
    if (isAuthenticationFailure(response.status, error.code))
      signOutForAuthenticationFailure();
    const fieldErrors: Record<string, string[]> = {};
    for (const field of error.fields || [])
      (fieldErrors[field.field] ??= []).push(field.message);
    if (error.code === "profile_required")
      window.dispatchEvent(new Event("spendsense:profile-required"));
    throw new ApiError(response.status, {
      code: error.code,
      message: error.message,
      requestId: error.request_id || response.headers.get("x-request-id"),
      fieldErrors,
    });
  }
  return payload as T;
}
export async function data<T>(
  path: string,
  options?: Parameters<typeof request>[1],
) {
  return (await request<{ data: T }>(path, options)).data;
}
