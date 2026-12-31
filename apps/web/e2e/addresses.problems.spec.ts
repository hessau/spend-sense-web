// Editing and the kind of transaction are part of the address, and a filtered list keeps its filters.
// Found by the test run of 2026-12-30 (cluster_h). Named like problems.spec.ts so that it only runs where the API can.
import type { Page } from "@playwright/test";
import type { TransactionResponse } from "../lib/api/models";
import { expect, test } from "./support/test";
import { account, reference } from "./support/make";
import { api } from "./support/users";

const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};
const amount = (page: Page) => page.getByRole("textbox", { name: "Amount", exact: true });

test.beforeEach(async ({ page }) => {
  const wallet = await account(page.request, "Wallet", { MXN: "1000" });
  const { currency, category } = await reference(page.request);
  await api<TransactionResponse>(page.request, "transactions", { account_id: wallet.id, currency_id: currency("MXN"), type: "expense", amount: "350.75",
    category_id: category("expense"), transaction_date: new Date().toISOString(), description: "Market" });
});

test("Back and a reload stay with the edit form's own address", async ({ page }) => {
  await page.goto("/transactions?type=expense");
  await page.getByRole("link", { name: "Market" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Transaction details" })).toBeVisible();
  await page.getByRole("button", { name: "Edit transaction" }).click();
  await expect(page).toHaveURL(/edit=1/);
  await expect(amount(page)).toHaveValue("350.75");

  await page.reload();
  await expect(amount(page)).toHaveValue("350.75");

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Transaction details" })).toBeVisible();
  await page.getByRole("button", { name: "Edit transaction" }).click();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Transaction details" })).toBeVisible();
  // The way back to the filtered list is still there.
  await page.getByRole("link", { name: "Back to history" }).click();
  await expect(page).toHaveURL(/\/transactions\?type=expense/);
});

test("choosing transfer can be undone, and keeps the amount that was typed", async ({ page }) => {
  await page.goto("/transactions/new");
  await amount(page).fill("45");
  await choose(page, "Transaction type", "transfer");
  await expect(page).toHaveURL(/type=transfer/);
  await expect(page.getByRole("button", { name: "Review transfer" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Review transfer" })).toBeVisible();

  await page.goto("/transactions/new");
  await amount(page).fill("45");
  await choose(page, "Transaction type", "transfer");
  await choose(page, "Transaction type", "expense");
  await expect(page).toHaveURL(/type=expense/);
  await expect(amount(page)).toHaveValue("45");
});

test("adding from a filtered list returns to the same filters, after Cancel and after Save", async ({ page }) => {
  await page.goto("/transactions?type=expense");
  await page.getByRole("link", { name: "Add transaction" }).click();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/transactions\?type=expense/);

  await page.getByRole("link", { name: "Add transaction" }).click();
  await amount(page).fill("12");
  await page.getByRole("combobox", { name: "Category", exact: true }).click();
  await page.getByRole("option").first().click();
  await page.getByRole("textbox", { name: "Description", exact: true }).fill("Bread");
  await page.getByRole("button", { name: "Save transaction" }).click();
  await expect(page).toHaveURL(/\/transactions\?type=expense/);
  await expect(page.getByRole("link", { name: "Bread" })).toBeVisible();
});
