import { authConfigured, getAuth } from "../../../../lib/auth/server";
import { getApiBaseUrl } from "../../../../lib/env";

const allowed =
  /^(me\/profile|currencies|account-types|categories(?:\/\d+(?:\/(?:deactivate|reactivate))?)?|accounts(?:\/\d+(?:\/(?:close|deactivate|reactivate|currencies(?:\/\d+(?:\/(?:deactivate|make-primary))?)?))?)?|transactions(?:\/\d+)?|transfers(?:\/\d+)?|dashboard\/summary)$/;
async function handler(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const headers = { "Cache-Control": "no-store" };
  const fail = (status: number, code: string, message: string) =>
    Response.json({ error: { code, message } }, { status, headers });
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !==
      new URL(process.env.APP_BASE_URL || request.url).origin
  )
    return fail(
      403,
      "invalid_origin",
      "Please submit this request from SpendSense.",
    );
  const path = (await context.params).path.join("/");
  if (!allowed.test(path)) return fail(404, "not_found", "Resource not found.");
  if (!authConfigured() || !(await getAuth().getSession()))
    return fail(401, "unauthorized", "Please log in to continue.");
  let token: string;
  try {
    token = (await getAuth().getAccessToken()).token;
  } catch {
    return fail(
      401,
      "session_expired",
      "Your session expired. Please log in again.",
    );
  }
  try {
    const target = new URL(`${getApiBaseUrl()}/v1/${path}`);
    target.search = new URL(request.url).search;
    const upstreamHeaders = new Headers({
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    });
    const key = request.headers.get("Idempotency-Key");
    if (key) upstreamHeaders.set("Idempotency-Key", key);
    const body = request.method === "GET" ? undefined : await request.text();
    if (body) upstreamHeaders.set("Content-Type", "application/json");
    const response = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders,
      body: body || undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
      redirect: "error",
    });
    const resultHeaders = new Headers(headers);
    resultHeaders.set(
      "Content-Type",
      response.headers.get("content-type") || "application/json",
    );
    const requestId = response.headers.get("x-request-id");
    if (requestId) resultHeaders.set("x-request-id", requestId);
    return new Response(
      response.status === 204 ? null : await response.text(),
      { status: response.status, headers: resultHeaders },
    );
  } catch {
    return fail(
      502,
      "upstream_unavailable",
      "The API response could not be received. Retry your request.",
    );
  }
}
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
