import { existsSync, readFileSync, rmSync } from "node:fs";
import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";
import { stack } from "./e2e/support/stack";

// Two ways to run:
// - Managed (the default): Playwright starts the app and the real API on an empty database, on their own
//   ports. Only the sign-in is made up. See "End-to-end tests" in the README.
// - External: set SPENDSENSE_E2E_BASE_URL to test an app that is already running, as before.
const first = process.env.SPENDSENSE_E2E_MANAGED === undefined;
const managed = first ? !process.env.SPENDSENSE_E2E_BASE_URL : process.env.SPENDSENSE_E2E_MANAGED === "1";
process.env.SPENDSENSE_E2E_MANAGED = managed ? "1" : "0";
const hasApi = managed && stack.hasApi;
// Keeps the app running for exploring by hand or with temporary tests, until `.auth/stop` appears.
const hold = managed && process.env.SPENDSENSE_E2E_HOLD === "1";
// Runs the temporary tests in e2e/explore against the app that is being held.
const reuse = managed && process.env.SPENDSENSE_E2E_REUSE === "1";

if (managed) {
  process.env.SPENDSENSE_E2E_BASE_URL = stack.baseURL;
  if (hasApi) {
    // The database is new for every run, so writing to it is safe.
    process.env.SPENDSENSE_E2E_ALLOW_WRITES = "1";
    process.env.SPENDSENSE_E2E_STORAGE_STATE = stack.files.session;
    process.env.SPENDSENSE_E2E_PENDING_STORAGE_STATE = stack.files.pending;
    if (first && !reuse) rmSync(stack.files.samples, { force: true });
    // Workers start after users.setup.ts has written this, and get the IDs of the past card statements from it.
    if (!first && existsSync(stack.files.samples)) Object.assign(process.env, JSON.parse(readFileSync(stack.files.samples, "utf8")).past);
  } else if (first) {
    console.log(`Tests that need the API will not run here. Missing: ${stack.missing}.`);
  }
}

const desktop = devices["Desktop Chrome"];
const mobile = { ...devices["iPhone 13"], defaultBrowserType: "chromium" as const };
const components = /components\.spec\.ts/;
const ownUsers = /(screens|problems)\.spec\.ts/;
const testIgnore = [/explore\//, components, ...(hasApi ? [] : [ownUsers])];
const users = { name: "users", testMatch: /users\.setup\.ts/ };
const dependencies = hasApi ? ["users"] : [];

function chooseProjects(): PlaywrightTestConfig["projects"] {
  if (stack.auth0)
    return [
      { name: "sign-in", testMatch: /auth\.setup\.ts/ },
      // The test user is new to an empty database, so it goes through onboarding.
      { name: "desktop", testMatch: /finance\.spec\.ts/, grep: /first-user onboarding/, use: desktop, dependencies: ["sign-in"] },
    ];
  if (hold) return [...(hasApi ? [users] : []), { name: "hold", testMatch: /support\/hold\.ts/, dependencies }];
  if (reuse) return [{ name: "desktop", testMatch: /explore\//, use: desktop }, { name: "mobile", testMatch: /explore\//, use: mobile }];
  return [
    ...(hasApi ? [users] : []),
    { name: "desktop", testIgnore, use: desktop, dependencies },
    // Onboarding needs a new user each time, so it runs once, on desktop.
    { name: "mobile", testIgnore, grepInvert: /first-user onboarding/, use: mobile, dependencies },
    ...(managed
      ? [
          { name: "components-desktop", testMatch: components, use: { ...desktop, baseURL: stack.storybookURL } },
          { name: "components-mobile", testMatch: components, use: { ...mobile, baseURL: stack.storybookURL } },
        ]
      : []),
  ];
}

// Refuse a port that is taken, so tests never write to an app they did not start.
const reuseExistingServer = reuse;
const next = "node node_modules/next/dist/bin/next";
const servers: PlaywrightTestConfig["webServer"] = [
  {
    name: "Web app",
    // Only this computer can open it: its sign-in settings are not secret.
    // Next closes a quiet connection after 5 seconds, sometimes just as a test uses it again.
    command: `${next} build && ${next} start --hostname 127.0.0.1 --port ${stack.webPort} --keepAliveTimeout 120000`,
    url: `${stack.baseURL}/login`,
    env: stack.webEnv,
    reuseExistingServer,
    timeout: 300_000,
  },
];
if (hasApi) {
  // Playwright starts these one after the other: the API reads the stand-in's keys when it starts.
  if (!stack.auth0)
    servers.push({
      name: "Stand-in for Auth0",
      command: "node e2e/support/issuer.mjs",
      url: `${stack.issuer.url}keys`,
      ignoreHTTPSErrors: true,
      env: { ISSUER_URL: stack.issuer.url, ISSUER_DIR: stack.issuer.dir },
      reuseExistingServer,
    });
  servers.push({
    name: "API",
    command: "bash e2e/support/start-api.sh",
    url: `${stack.apiURL}/v1/health/ready`,
    env: stack.apiEnv,
    reuseExistingServer,
    timeout: 1_200_000,
  });
}
if (!stack.auth0 && !hold && !reuse)
  servers.push({
    name: "Storybook",
    // The build prints hundreds of harmless warnings; show its output only when it fails.
    command: `log=$(mktemp); pnpm --dir ../storybook build-storybook >"$log" 2>&1 || { tail -n 40 "$log"; exit 1; }; pnpm --dir ../storybook exec vite preview --outDir storybook-static --port ${stack.storybookPort} --strictPort`,
    url: `${stack.storybookURL}/index.json`,
    timeout: 300_000,
  });

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // The real API and several browsers share one computer, which can be a small or a busy one.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "../../test-runs/playwright-report" }]],
  use: {
    baseURL: process.env.SPENDSENSE_E2E_BASE_URL || "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: chooseProjects(),
  webServer: managed ? servers : undefined,
});
