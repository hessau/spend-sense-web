// A refusal says which field is wrong, beside that field. Found by the test run of 2026-12-30 (cluster_a).
// The file name ends in problems.spec.ts so that, like problems.spec.ts, it only runs where the API can.
import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { account } from "./support/make";

const blob = /category or direction|Invalid transfer fields|time zone/;
const refused = (page: Page) => page.getByRole("alert").filter({ hasText: "Request validation failed" });
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
/** The field is marked as wrong and its own text says why. */
async function marked(page: Page, name: string, why: RegExp) {
  await expect(field(page, name)).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".MuiFormControl-root").filter({ has: field(page, name) }).locator(".MuiFormHelperText-root")).toHaveText(why);
  await expect(page.getByRole("alert").filter({ hasText: blob })).toHaveCount(0);
}

for (const path of ["/dashboard", "/transactions"])
  test(`a period that ends before it starts is explained beside the date on ${path}`, async ({ page }) => {
    await account(page.request, "Wallet", { MXN: "100" });
    await page.goto(path);
    await page.getByLabel("From (local date)").fill("2026-12-10");
    // The list keeps its filters in the address, and the next one builds on it.
    if (path === "/transactions") await expect(page).toHaveURL(/from=2026-12-10/);
    await page.getByLabel("Through (local date)").fill("2026-12-01");
    await expect(page.getByText("Choose a day on or after the From date.")).toBeVisible();
    await expect(refused(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
    await page.getByLabel("Through (local date)").fill("2026-12-10");
    await expect(page.getByText("Choose a day on or after the From date.")).toHaveCount(0);
    await expect(refused(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

test.describe("a refused transaction", () => {
  test.beforeEach(async ({ page }) => {
    await account(page.request, "Wallet", { MXN: "100" });
    await page.goto("/transactions/new");
    await page.getByRole("combobox", { name: "Category" }).click();
    await page.getByRole("option").first().click();
  });
  test("names the description when it is only spaces, and keeps what was typed", async ({ page }) => {
    await field(page, "Amount").fill("10");
    await field(page, "Description").fill("   ");
    await page.getByRole("button", { name: "Save transaction" }).click();
    await marked(page, "Description", /1 to 300 characters/);
    await expect(field(page, "Amount")).toHaveValue("10");
  });
  test("names the amount when it is too large", async ({ page }) => {
    await field(page, "Amount").fill("12345678901234567");
    await field(page, "Description").fill("Too much");
    await page.getByRole("button", { name: "Save transaction" }).click();
    await marked(page, "Amount", /15 digits/);
    await expect(field(page, "Description")).toHaveValue("Too much");
  });
});

test.describe("a transfer", () => {
  test.beforeEach(async ({ page }) => {
    await account(page.request, "Pesos and dollars", { MXN: "20000", USD: "10" });
    await account(page.request, "Dollars", { USD: "0" });
  });
  const choose = async (page: Page, label: string, option: string) => {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };
  test("that does not agree with its rate names the destination amount", async ({ page }) => {
    await page.goto("/transfers/new");
    await choose(page, "Source account", "Pesos and dollars");
    await choose(page, "Destination account", "Dollars");
    await field(page, "Source amount").fill("333");
    await field(page, "Destination amount").fill("19.30");
    await field(page, "Exchange rate").fill("0.058");
    await page.getByRole("button", { name: "Review transfer" }).click();
    await page.getByRole("button", { name: "Confirm transfer" }).click();
    await marked(page, "Destination amount", /source amount times the exchange rate/);
  });
  test("cannot take a description longer than the API accepts", async ({ page }) => {
    await page.goto("/transfers/new");
    await field(page, "Description (optional)").fill("x".repeat(320));
    await expect(field(page, "Description (optional)")).toHaveValue("x".repeat(300));
  });
  // Requirement 8.7 and FE-12: an exchange inside one account is a real movement of money.
  test("exchanges currencies inside one account", async ({ page }) => {
    await page.goto("/transfers/new");
    await choose(page, "Source account", "Pesos and dollars");
    await choose(page, "Destination account", "Pesos and dollars");
    await choose(page, "Destination currency", "USD");
    await field(page, "Source amount").fill("400");
    await field(page, "Destination amount").fill("20");
    await field(page, "Exchange rate").fill("0.05");
    await page.getByRole("button", { name: "Review transfer" }).click();
    await page.getByRole("button", { name: "Confirm transfer" }).click();
    await expect(page).toHaveURL(/\/transactions/);
    await page.goto("/accounts");
    await expect(page.getByText(/MXN\s*19,600\.00/)).toBeVisible();
    await expect(page.getByText(/USD\s*30\.00/)).toBeVisible();
  });
  // The same account and the same currency moves nothing, so it is still refused.
  test("will not move money from a currency to itself", async ({ page }) => {
    await page.goto("/transfers/new");
    await choose(page, "Source account", "Pesos and dollars");
    await choose(page, "Destination account", "Pesos and dollars");
    await field(page, "Source amount").fill("400");
    await expect(page.getByRole("button", { name: "Review transfer" })).toBeDisabled();
  });
});
