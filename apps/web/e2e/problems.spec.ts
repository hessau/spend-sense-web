// What the app does when the API is slow, fails or refuses, or its answer is lost.
// The API is the real one. Only a failure that cannot be caused on demand is made up, for that one call.
import type { Page, Route } from "@playwright/test";
import type { Category } from "../lib/api/models";
import { expect, test } from "./support/test";
import { api } from "./support/users";

const intercept = (page: Page, method: string, path: string, handle: (route: Route) => Promise<void> | void) =>
  page.route(`**/api/backend/${path}`, (route) => (route.request().method() === method ? handle(route) : route.fallback()));
const refuse = (status: number, code: string, message: string) => (route: Route) =>
  route.fulfill({ status, json: { error: { code, message, request_id: "test-request" } } });

test("shows that it is loading while the API is slow", async ({ page }) => {
  await intercept(page, "GET", "dashboard/summary*", () => {});
  await page.goto("/dashboard");
  await expect(page.getByRole("status").filter({ hasText: "Loading your financial information…" })).toBeVisible();
});

test("explains a failed read, and recovers with Try again", async ({ page }) => {
  await intercept(page, "GET", "accounts", refuse(500, "internal_error", "Something went wrong on our side."));
  await page.goto("/accounts");
  const alert = page.getByRole("alert").filter({ hasText: "Something went wrong on our side." });
  await expect(alert).toContainText("Request reference: test-request");
  await page.unroute("**/api/backend/accounts");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Accounts" })).toBeVisible();
});

test("signs out when the session is no longer valid", async ({ page }) => {
  await page.route("**/auth/logout", (route) => route.fulfill({ contentType: "text/html", body: "signed out" }));
  await intercept(page, "GET", "me/profile", refuse(401, "session_expired", "Your session expired. Please log in again."));
  await page.goto("/dashboard");
  await expect(page.getByText("signed out")).toBeVisible();
});

test.describe("saving a category", () => {
  const books = async (page: Page) => (await api<Category[]>(page.request, "categories")).filter(({ name }) => name === "Books");
  test.beforeEach(async ({ page }) => {
    await page.goto("/categories");
    await page.getByRole("button", { name: "Add category" }).click();
    await expect(page.getByRole("textbox", { name: "Category name" })).toBeFocused();
    await page.getByRole("textbox", { name: "Category name" }).fill("  Books ");
  });

  test("saves it once, even when Enter is pressed twice, and then shows it", async ({ page }) => {
    let sent = 0;
    await intercept(page, "POST", "categories", async (route) => {
      sent += 1;
      await new Promise((done) => setTimeout(done, 300));
      await route.continue();
    });
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Books", { exact: true })).toBeVisible();
    expect(sent).toBe(1);
    expect(await books(page)).toHaveLength(1);
  });

  test("shows the API's refusal and keeps what was typed", async ({ page }) => {
    const field = page.getByRole("textbox", { name: "Category name" });
    await api(page.request, "categories", { name: "Books", type: "expense" });
    await page.getByRole("button", { name: "Save category" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    await expect(field).toHaveValue("  Books ");
    expect(await books(page)).toHaveLength(1);
  });

  test("says that the answer was lost", async ({ page }) => {
    await intercept(page, "POST", "categories", (route) => route.abort());
    await page.getByRole("button", { name: "Save category" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText("The response was lost. Please try again.");
  });

  test("closes with Escape and returns to the button that opened it", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add category" })).toBeFocused();
  });
});
