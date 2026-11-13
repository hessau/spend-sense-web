import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.SPENDSENSE_E2E_BASE_URL || "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: process.env.SPENDSENSE_E2E_BASE_URL
    ? undefined
    : {
        command: "node node_modules/next/dist/bin/next dev --port 3000",
        url: "http://localhost:3000/login",
        reuseExistingServer: !process.env.CI,
      },
});
