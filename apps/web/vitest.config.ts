import { defineConfig } from "vitest/config";

// GitHub runs in UTC, where a forgotten time zone offset changes nothing and no test would notice.
process.env.TZ = "America/Mexico_City";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    include: ["test/**/*.test.{ts,tsx}"],
    setupFiles: ["./test/setup.ts"],
    css: true,
    // Page tests can pass 5 seconds, the default, when the computer is busy with the other checks.
    testTimeout: 15_000,
  },
});
