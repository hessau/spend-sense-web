import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../lib/api";

function response(body: unknown, init: ResponseInit = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    ...init,
  });
}

describe("server API client", () => {
  it("serializes query parameters, JSON bodies, and bearer tokens", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response({ ok: true }));
    const client = createApiClient({
      baseUrl: "https://api.example.test/v1/",
      getAccessToken: async () => "token-123",
      fetchImpl,
    });

    await client.request<{ ok: boolean }>("/people", {
      method: "POST",
      query: { page: 2, active: true },
      body: { name: "Me" },
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      new URL("https://api.example.test/v1/people?page=2&active=true"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Me" }),
        headers: expect.any(Headers),
      }),
    );

    const request = fetchImpl.mock.calls[0]?.[1] as RequestInit;
    const headers = request.headers as Headers;
    expect(headers.get("authorization")).toBe("Bearer token-123");
    expect(headers.get("content-type")).toBe("application/json");
  });

  it("normalizes backend errors", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.test",
      fetchImpl: vi.fn().mockResolvedValue(
        response(
          {
            code: "validation_error",
            message: "Review the form.",
            fieldErrors: { name: ["Name is required."] },
            requestId: "req-123",
          },
          { status: 422 },
        ),
      ),
    });

    await expect(
      client.request("people", { method: "POST" }),
    ).rejects.toMatchObject({
      status: 422,
      code: "validation_error",
      message: "Review the form.",
      requestId: "req-123",
      fieldErrors: { name: ["Name is required."] },
    });
  });

  it("requires an absolute API base URL", () => {
    expect(() => createApiClient({ baseUrl: "/api" })).toThrow(
      /absolute HTTP or HTTPS URL/,
    );
  });
});
