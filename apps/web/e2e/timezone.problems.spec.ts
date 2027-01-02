// The saved time zone decides the day of a moment, whatever the device's clock says (test run of 2026-12-30, cluster_d).
// Named like problems.spec.ts so that it only runs where the API can.
import type { TransactionResponse } from "../lib/api/models";
import { expect, test } from "./support/test";
import { account, reference } from "./support/make";
import { api } from "./support/users";

// The device is far from the saved zone: 30 November 21:00 in Mexico City is 1 December 12:00 in Tokyo.
test.use({ timezoneId: "Asia/Tokyo" });
const zone = "America/Mexico_City";
const moment = "2026-12-01T03:00:00Z";

test.describe("with a saved time zone and a device in another", () => {
  test.beforeEach(async ({ page }) => {
    const wallet = await account(page.request, "Wallet", { MXN: "0" });
    const { currency, category } = await reference(page.request);
    await api(page.request, "budget-settings", { timezone: zone, account_roles: [{ account_id: wallet.id, role: "available" }] });
    await api<TransactionResponse>(page.request, "transactions", { account_id: wallet.id, currency_id: currency("MXN"), type: "expense", amount: "75",
      category_id: category("expense"), transaction_date: moment, description: "Late dinner" });
  });

  test("the dashboard counts a moment in the month it has in the saved zone", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByText(`Time zone: ${zone}.`, { exact: false })).toBeVisible();
    await expect(page.getByText("Reporting timezone: UTC", { exact: false })).toHaveCount(0);
    await page.getByLabel("From (local date)").fill("2026-11-01");
    await page.getByLabel("Through (local date)").fill("2026-11-30");
    await expect(page.getByText("Late dinner")).toBeVisible();
    await page.getByLabel("From (local date)").fill("2026-12-01");
    await page.getByLabel("Through (local date)").fill("2026-12-31");
    await expect(page.getByText("No income or expenses in this period.", { exact: false })).toBeVisible();
    await expect(page.getByText("Late dinner")).toHaveCount(0);
  });

  test("the list filters and shows a moment by the saved zone", async ({ page }) => {
    await page.goto("/transactions?from=2026-11-30&to=2026-11-30");
    const row = page.getByRole("link", { name: /Late dinner/ });
    await expect(row).toBeVisible();
    const shown = new Date(moment).toLocaleString("en-US", { timeZone: zone });
    await expect(page.getByText(shown, { exact: false }).first()).toBeVisible();
    await page.goto("/transactions?from=2026-12-01&to=2026-12-01");
    await expect(page.getByText("No transactions", { exact: false }).or(page.getByText("Late dinner"))).toBeVisible();
    await expect(page.getByText("Late dinner")).toHaveCount(0);
  });

  test("editing shows the saved zone's time and saves the same moment", async ({ page }) => {
    await page.goto("/transactions");
    await page.getByRole("link", { name: /Late dinner/ }).click();
    await expect(page).toHaveURL(/\/transactions\/\d+/);
    const id = Number(/transactions\/(\d+)/.exec(page.url())![1]);
    await page.getByRole("button", { name: "Edit transaction" }).click();
    const date = page.getByLabel("Date and time (local)");
    await expect(date).toHaveValue("2026-11-30T21:00");
    await expect(page.getByText(`The time in ${zone}, your saved time zone.`)).toBeVisible();
    await page.getByRole("textbox", { name: "Description", exact: true }).fill("Late supper");
    await page.getByRole("button", { name: "Save transaction" }).click();
    await expect(page.getByText("Late supper").first()).toBeVisible();
    expect(new Date((await api<TransactionResponse>(page.request, `transactions/${id}`)).transaction_date).toISOString()).toBe(new Date(moment).toISOString());
  });

  test("settings show the saved zone", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Time zone", exact: true })).toBeVisible();
    await expect(page.getByText(zone, { exact: true })).toBeVisible();
  });
});

test("before a time zone is saved, the dashboard still says UTC and the device's days", async ({ page }) => {
  await account(page.request, "Wallet", { MXN: "10" });
  await page.goto("/dashboard");
  await expect(page.getByText("Reporting timezone: UTC", { exact: false })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("Not chosen yet.", { exact: false })).toBeVisible();
});
