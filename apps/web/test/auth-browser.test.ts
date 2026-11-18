import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("navigates through SDK logout once when concurrent requests lose authentication", async () => {
  vi.resetModules();
  const replace = vi.fn();
  vi.stubGlobal("window", { location: { replace } });
  const { signOutForAuthenticationFailure } = await import("../lib/auth/browser");
  signOutForAuthenticationFailure();
  signOutForAuthenticationFailure();
  expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/logout");
});
