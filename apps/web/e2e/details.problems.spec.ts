// Small things the test run of 2026-12-30 found one by one: wording, a filter that was dropped, where the focus goes.
// Named like problems.spec.ts so that it only runs where the API can.
import type { Page } from "@playwright/test";
import type { TransactionResponse, TransferResponse } from "../lib/api/models";
import { expect, test } from "./support/test";
import { account, reference } from "./support/make";
import { api } from "./support/users";

const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};
const now = () => new Date().toISOString();

test("a category with one transaction says so in the singular", async ({ page }) => {
  const wallet = await account(page.request, "Wallet", { MXN: "0" });
  const { currency } = await reference(page.request);
  const books = await api<{ id: number }>(page.request, "categories", { name: "Books", type: "expense" });
  await api<TransactionResponse>(page.request, "transactions", { account_id: wallet.id, currency_id: currency("MXN"), type: "expense", amount: "10",
    category_id: books.id, transaction_date: now(), description: "Novel" });
  await page.goto("/categories");
  await expect(page.getByText("1 transaction", { exact: true })).toBeVisible();
  await expect(page.getByText("1 transactions", { exact: true })).toHaveCount(0);
});

test("choosing an account keeps the currency filter when the account holds that currency", async ({ page }) => {
  await account(page.request, "Both", { MXN: "0", USD: "0" });
  await account(page.request, "Pesos only", { MXN: "0" });
  const { currency } = await reference(page.request);
  await page.goto(`/transactions?currency_id=${currency("USD")}`);
  await choose(page, "Account", "Both");
  await expect(page).toHaveURL(new RegExp(`currency_id=${currency("USD")}`));
  await expect(page).toHaveURL(/account_id=/);
  // An account without it cannot keep it.
  await choose(page, "Account", "Pesos only");
  await expect(page).not.toHaveURL(/currency_id=/);
});

test("a period with only an opening balance says there is no income or spending", async ({ page }) => {
  await account(page.request, "Wallet", { MXN: "100" });
  await page.goto("/dashboard");
  await expect(page.getByText("No income or expenses in this period.", { exact: false })).toBeVisible();
  await expect(page.getByText(/^Income · /)).toHaveCount(0);
});

test.describe("a transfer", () => {
  test("shows only what it has, each with its name", async ({ page }) => {
    const [wallet, savings] = [await account(page.request, "Wallet", { MXN: "100" }), await account(page.request, "Savings", { MXN: "0" })];
    const { currency } = await reference(page.request);
    const made = await api<TransferResponse>(page.request, "transfers", { source_account_id: wallet.id, source_currency_id: currency("MXN"), source_amount: "40",
      destination_account_id: savings.id, destination_currency_id: currency("MXN"), destination_amount: "40", exchange_rate: "1", transfer_date: now() });
    await page.goto(`/transactions/${made.source_transaction_id}`);
    const panel = page.locator(".MuiPaper-root").filter({ hasText: "One linked transfer" });
    await expect(panel.getByText("Exchange rate: 1 MXN per 1 MXN")).toBeVisible();
    await expect(panel.getByText(/^Date: /)).toBeVisible();
    await expect(panel.getByText(/^Description:/)).toHaveCount(0);
    await expect(panel.getByText(/^Notes:/)).toHaveCount(0);
    expect(await panel.locator("p:empty").count()).toBe(0);
  });

  test("moves the keyboard to Confirm when the review appears", async ({ page }) => {
    await account(page.request, "Wallet", { MXN: "100" });
    await account(page.request, "Savings", { MXN: "0" });
    await page.goto("/transfers/new");
    await page.getByRole("textbox", { name: "Source amount", exact: true }).fill("40");
    await page.getByRole("button", { name: "Review transfer" }).click();
    await expect(page.getByRole("button", { name: "Confirm transfer" })).toBeFocused();
  });
});

test("an account's header says its type once, and its names stop at what the API accepts", async ({ page }) => {
  const wallet = await account(page.request, "Wallet", { MXN: "0" });
  await page.goto(`/accounts/${wallet.id}`);
  await expect(page.getByText("Transactional · active", { exact: true })).toBeVisible();
  await page.goto("/accounts");
  await page.getByRole("combobox", { name: "Status", exact: true }).click();
  await expect(page.getByRole("option", { name: "Inactive", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/accounts/new");
  await expect(page.getByRole("textbox", { name: "Account name", exact: true })).toHaveAttribute("maxlength", "150");
  await expect(page.getByRole("textbox", { name: "Alias (optional)", exact: true })).toHaveAttribute("maxlength", "50");
});

test("the period shows only the currencies that had income or expenses in it", async ({ page }) => {
  const wallet = await account(page.request, "Both currencies", { MXN: "500", USD: "20" });
  const { currency } = await reference(page.request);
  await api<TransactionResponse>(page.request, "transactions", { account_id: wallet.id, currency_id: currency("MXN"), type: "expense", amount: "30",
    category_id: 6, transaction_date: now(), description: "Lunch" });
  await page.goto("/dashboard");
  await expect(page.getByText("Expenses · MXN", { exact: true })).toBeVisible();
  // USD holds money but nothing happened in the period, so "+USD 0.00 / −USD 0.00" says nothing.
  await expect(page.getByText("Income · USD", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Expenses · USD", { exact: true })).toHaveCount(0);
  // Its balance is still shown, so the money is not hidden.
  await expect(page.getByText("Current balance · USD", { exact: true })).toBeVisible();
});
