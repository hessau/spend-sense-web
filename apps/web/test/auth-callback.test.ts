import { afterEach, describe, expect, it, vi } from "vitest";
import { getAuth } from "../lib/auth/server";

const callback = vi.hoisted(() => ({
  run: undefined as undefined | ((error: Error | null) => Promise<Response>),
}));

vi.mock("@auth0/nextjs-auth0/server", () => ({
  Auth0Client: class {
    constructor(options: { onCallback: NonNullable<typeof callback.run> }) {
      callback.run = options.onCallback;
    }
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("authentication callback", () => {
  async function redirect(error: Error | null) {
    vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
    getAuth();
    return callback.run!(error);
  }

  it("reports missing API authorization and logs the provider reason", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = Object.assign(
      new Error('Client "web-client" is not authorized to access resource server "https://api.spendsense.local".'),
      { code: "invalid_request" },
    );
    const error = Object.assign(new Error("Authorization failed", { cause }), {
      code: "authorization_error",
      token: "must-not-be-logged",
    });
    const response = await redirect(error);
    expect(response.headers.get("location")).toBe("http://localhost:3000/login?error=api_access");
    expect(log).toHaveBeenCalledWith("[auth] Sign-in callback failed", {
      code: "authorization_error",
      message: "Authorization failed",
      causeCode: "invalid_request",
      causeMessage: cause.message,
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("must-not-be-logged");
  });

  it("keeps other callback errors generic in the browser", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await redirect(new Error("Invalid state"));
    expect(response.headers.get("location")).toBe("http://localhost:3000/login?error=authentication");
  });

  it("redirects successful sign-in to the dashboard without an error log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await redirect(null);
    expect(response.headers.get("location")).toBe("http://localhost:3000/dashboard");
    expect(log).not.toHaveBeenCalled();
  });
});
