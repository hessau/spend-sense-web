import { afterEach, expect, it, vi } from "vitest";
import { data } from "../lib/api/browser";
import { signOutForAuthenticationFailure } from "../lib/auth/browser";
vi.mock("../lib/auth/browser", async (original) => ({
  ...await original<typeof import("../lib/auth/browser")>(),
  signOutForAuthenticationFailure: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it.each([
  [401, "unauthorized"],
  [401, "session_expired"],
  [403, "access_denied"],
  [403, "forbidden"],
])("signs out on authentication failure %s/%s", async (status, code) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: { code } }, { status })));
  await expect(data("me/profile")).rejects.toMatchObject({ status, code });
  expect(signOutForAuthenticationFailure).toHaveBeenCalledOnce();
});
it("signs out when an unauthenticated response has no JSON body", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Unauthorized", { status: 401 })));
  await expect(data("me/profile")).rejects.toMatchObject({ status: 401 });
  expect(signOutForAuthenticationFailure).toHaveBeenCalledOnce();
});
it.each([
  [403, "profile_required"],
  [403, "invalid_origin"],
  [500, "internal_error"],
  [503, "dependency_unavailable"],
])("keeps the session for %s/%s", async (status, code) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: { code } }, { status })));
  await expect(data("me/profile")).rejects.toMatchObject({ status, code });
  expect(signOutForAuthenticationFailure).not.toHaveBeenCalled();
});
it("normalizes the Scalar error envelope and request reference", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          {
            error: {
              code: "validation_error",
              message: "Review amount.",
              request_id: "request-1",
              fields: [
                { field: "amount", message: "Too many decimal places." },
              ],
            },
          },
          { status: 400 },
        ),
      ),
  );
  await expect(
    data("transactions", { method: "POST", json: { amount: "1.001" } }),
  ).rejects.toMatchObject({
    status: 400,
    requestId: "request-1",
    fieldErrors: { amount: ["Too many decimal places."] },
  });
});
it("treats malformed success responses as unknown outcomes", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("lost response", { status: 201 })),
  );
  await expect(data("transfers", { method: "POST" })).rejects.toMatchObject({
    status: 0,
    code: "invalid_response",
  });
});
