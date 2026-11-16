import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../app/api/backend/[...path]/route";
const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getAccessToken: vi.fn(),
}));
vi.mock("../lib/auth/server", () => ({
  authConfigured: () => true,
  getAuth: () => auth,
}));
vi.mock("../lib/env", () => ({ getApiBaseUrl: () => "http://backend.test" }));
const context = (path: string) => ({
  params: Promise.resolve({ path: path.split("/") }),
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe("server authentication boundary", () => {
  it("keeps proposed card endpoints disabled by default", async () => {
    vi.stubEnv("CREDIT_CARD_EXPERIENCE_ENABLED", "false");
    const result = await GET(new Request("http://localhost/api/backend/accounts/10/credit-card-summary"), context("accounts/10/credit-card-summary"));
    expect(result.status).toBe(404);
    expect(auth.getAccessToken).not.toHaveBeenCalled();
  });
  it("authenticates enabled card endpoints and forwards recovery keys", async () => {
    vi.stubEnv("CREDIT_CARD_EXPERIENCE_ENABLED", "true");
    auth.getSession.mockResolvedValue({ user: { sub: "user" } });
    auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
    const fetcher = vi.fn().mockResolvedValue(Response.json({ data: { id: 301 } }, { status: 201 }));
    vi.stubGlobal("fetch", fetcher);
    const result = await POST(new Request("http://localhost/api/backend/statements/201/payments", { method: "POST", headers: { origin: "http://localhost", "Idempotency-Key": "original-payment" }, body: JSON.stringify({ amount: "100.00" }) }), context("statements/201/payments"));
    expect(result.status).toBe(201);
    expect(fetcher.mock.calls[0]![1].headers.get("Idempotency-Key")).toBe("original-payment");
    expect(fetcher.mock.calls[0]![0].toString()).toBe("http://backend.test/v1/statements/201/payments");
  });
  it("rejects requests without a user session", async () => {
    auth.getSession.mockResolvedValue(null);
    const result = await GET(
      new Request("http://localhost/api/backend/accounts"),
      context("accounts"),
    );
    expect(result.status).toBe(401);
    expect(result.headers.get("cache-control")).toBe("no-store");
  });
  it("rejects cross-origin mutations before accessing tokens", async () => {
    const result = await POST(
      new Request("http://localhost/api/backend/accounts", {
        method: "POST",
        headers: { origin: "http://untrusted.test" },
      }),
      context("accounts"),
    );
    expect(result.status).toBe(403);
    expect(auth.getAccessToken).not.toHaveBeenCalled();
  });
  it("does not proxy arbitrary URLs or unknown API resources", async () => {
    const result = await GET(
      new Request("http://localhost/api/backend/anything"),
      context("https://foreign.test"),
    );
    expect(result.status).toBe(404);
  });
  it("attaches the access token and idempotency key only to the configured backend", async () => {
    auth.getSession.mockResolvedValue({ user: { sub: "user" } });
    auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { data: { id: 3 } },
          { status: 201, headers: { "x-request-id": "req-3" } },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const result = await POST(
      new Request("http://localhost/api/backend/transfers", {
        method: "POST",
        headers: {
          origin: "http://localhost",
          "Idempotency-Key": "logical-transfer",
        },
        body: JSON.stringify({ source_amount: "100" }),
      }),
      context("transfers"),
    );
    expect(result.status).toBe(201);
    expect(result.headers.get("x-request-id")).toBe("req-3");
    expect(fetcher.mock.calls[0]![0].toString()).toBe(
      "http://backend.test/v1/transfers",
    );
    expect(fetcher.mock.calls[0]![1].headers.get("Authorization")).toBe(
      "Bearer server-only-token",
    );
    expect(fetcher.mock.calls[0]![1].headers.get("Idempotency-Key")).toBe(
      "logical-transfer",
    );
    expect(JSON.stringify(await result.json())).not.toContain(
      "server-only-token",
    );
  });
  it("requests sign-in again when a token cannot be refreshed", async () => {
    auth.getSession.mockResolvedValue({});
    auth.getAccessToken.mockRejectedValue(new Error("expired"));
    const result = await GET(
      new Request("http://localhost/api/backend/accounts"),
      context("accounts"),
    );
    expect(result.status).toBe(401);
    expect((await result.json()).error.code).toBe("session_expired");
  });
});
