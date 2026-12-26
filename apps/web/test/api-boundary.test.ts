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
  it("forwards a keyless enabled payment preview with authentication", async () => {
    vi.stubEnv("CREDIT_CARD_EXPERIENCE_ENABLED", "true");
    auth.getSession.mockResolvedValue({ user: { sub: "test-user" } });
    auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
    const upstream = vi.fn().mockResolvedValue(Response.json({ data: { allocation_amount: "10" } }));
    vi.stubGlobal("fetch", upstream);
    const payload = { source_account_id: 4, amount: "10", transfer_date: "2026-11-16T12:00:00Z" };
    const response = await POST(new Request("http://localhost/api/backend/statements/82/payment-preview", {
      method: "POST", headers: { Origin: "http://localhost" }, body: JSON.stringify(payload),
    }), context("statements/82/payment-preview"));
    expect(response.status).toBe(200);
    expect(upstream.mock.calls[0]![0].toString()).toBe("http://backend.test/v1/statements/82/payment-preview");
    expect(upstream.mock.calls[0]![1].headers.get("Authorization")).toBe("Bearer server-only-token");
    expect(upstream.mock.calls[0]![1].headers.has("Idempotency-Key")).toBe(false);
    expect(JSON.parse(upstream.mock.calls[0]![1].body)).toEqual(payload);
  });
  it.each([["true", 200], ["false", 404]])("offers the billing schedule preview only while cards are enabled: %s", async (enabled, status) => {
    vi.stubEnv("CREDIT_CARD_EXPERIENCE_ENABLED", enabled);
    auth.getSession.mockResolvedValue({ user: { sub: "test-user" } });
    auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
    const upstream = vi.fn().mockResolvedValue(Response.json({ data: { closing_day: 20 } }));
    vi.stubGlobal("fetch", upstream);
    const payload = { closing_date: "2026-11-20", due_rule: { type: "days_after_close", days: 15 } };
    const ask = (path: string) => POST(new Request(`http://localhost/api/backend/${path}`, {
      method: "POST", headers: { Origin: "http://localhost" }, body: JSON.stringify(payload),
    }), context(path));
    expect((await ask("billing-schedule-preview")).status).toBe(status);
    expect(upstream).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
    if (status === 200) {
      expect(upstream.mock.calls[0]![0].toString()).toBe("http://backend.test/v1/billing-schedule-preview");
      expect(upstream.mock.calls[0]![1].headers.get("Authorization")).toBe("Bearer server-only-token");
      expect(JSON.parse(upstream.mock.calls[0]![1].body)).toEqual(payload);
    }
    expect((await ask("billing-schedule-preview/other")).status).toBe(404);
  });
  it("rejects the removed standalone installment-schedule route", async () => {
    vi.stubEnv("CREDIT_CARD_EXPERIENCE_ENABLED", "true");
    const response = await GET(new Request("http://localhost/api/backend/installment-plans/51/installments"), context("installment-plans/51/installments"));
    expect(response.status).toBe(404);
    expect(auth.getAccessToken).not.toHaveBeenCalled();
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
  it("returns an authentication response when reading the session fails", async () => {
    auth.getSession.mockRejectedValueOnce(new Error("Invalid session"));
    const response = await GET(new Request("http://localhost/api/backend/me/profile"), context("me/profile"));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("session_expired");
    expect(auth.getAccessToken).not.toHaveBeenCalled();
  });
  it.each([401, 403, 500, 503])("preserves backend status %s and its request reference", async (status) => {
    auth.getSession.mockResolvedValue({});
    auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
    const payload = { error: { code: status === 401 ? "unauthorized" : status === 403 ? "profile_required" : "internal_error", request_id: "request-profile" } };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(payload, { status })));
    const response = await GET(new Request("http://localhost/api/backend/me/profile"), context("me/profile"));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(payload);
  });
});

it("authenticates and forwards the available timezone catalog", async () => {
  auth.getSession.mockResolvedValue({ user: { sub: "user" } });
  auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
  const payload = { data: [{ id: "America/Mexico_City", name: "Mexico City", country_code: "MX" }] };
  const upstream = vi.fn().mockResolvedValue(Response.json(payload));
  vi.stubGlobal("fetch", upstream);
  const response = await GET(new Request("http://localhost/api/backend/timezones"), context("timezones"));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(payload);
  expect(upstream.mock.calls[0]![0].toString()).toBe("http://backend.test/v1/timezones");
  expect(upstream.mock.calls[0]![1].headers.get("Authorization")).toBe("Bearer server-only-token");
  auth.getSession.mockResolvedValue(null);
  upstream.mockClear();
  expect((await GET(new Request("http://localhost/api/backend/timezones"), context("timezones"))).status).toBe(401);
  expect(upstream).not.toHaveBeenCalled();
});
