import { afterEach, expect, it, vi } from "vitest";
import { data } from "../lib/api/browser";
afterEach(() => vi.unstubAllGlobals());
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
