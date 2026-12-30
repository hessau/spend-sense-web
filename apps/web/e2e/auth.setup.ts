// Signs the test user in through Auth0's own login page. Only runs with SPENDSENSE_E2E_AUTH0=1.
// The email and password come from apps/web/.env.e2e, which is never committed.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { stack } from "./support/stack";

// Traces and reports record what is typed, so the password must not be typed the usual way.
test.use({ trace: "off" });

test("signs in the test user", async ({ page }) => {
  const login = await page.goto("/auth/login");
  expect(login?.status(), `Auth0 refused to show its login page. Add ${stack.baseURL}/auth/callback to the application's Allowed Callback URLs.`).toBeLessThan(400);
  const email = page.locator('input[name="username"], input[name="email"]').first();
  const password = page.locator('input[name="password"]');
  // Auth0 puts a hidden copy of the button first, which cannot be clicked.
  const next = page.locator('button[type="submit"]:not([aria-hidden="true"]):visible').first();

  await email.fill(stack.user.email);
  // Some Auth0 login pages ask for the email first and the password on a second screen.
  if (!(await password.isVisible())) await next.click();
  await password.evaluate((field: HTMLInputElement, value) => {
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, stack.user.password);
  await next.click();

  // Auth0 asks for consent the first time an app on localhost signs a user in.
  const accept = page.getByRole("button", { name: "Accept", exact: true });
  // It can also offer to make a passkey, which a test browser cannot use.
  const noPasskey = page.getByRole("button", { name: "Continue without passkeys" });
  await expect(async () => {
    if (await noPasskey.isVisible()) await noPasskey.click();
    if (await accept.isVisible()) await accept.click();
    expect(new URL(page.url()).origin).toBe(new URL(stack.baseURL).origin);
  }, "Auth0 did not return to the app. Check the test user's email and password.").toPass({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/(dashboard|onboarding)$/);

  mkdirSync(path.dirname(stack.files.pending), { recursive: true });
  await page.context().storageState({ path: stack.files.pending });
});
