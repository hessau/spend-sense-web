// Text is not cut or broken inside its own box. Found by the test run of 2026-12-30 (cluster_f).
// fitsTheScreen only sees a page that scrolls sideways, so these look at the boxes themselves.
// Named like problems.spec.ts so that it only runs where the API can.
import type { Locator } from "@playwright/test";
import type { Category, TransactionResponse } from "../lib/api/models";
import { expect, fitsTheScreen, test } from "./support/test";
import { account, reference } from "./support/make";
import { api } from "./support/users";

/** How many lines the text takes, and whether it is cut by its own box or by the screen. */
const shape = (text: Locator) => text.evaluate((element) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
  const box = element.getBoundingClientRect();
  return { lines: tops.size, cut: element.scrollWidth > element.clientWidth, right: box.right, screen: document.documentElement.clientWidth };
});

test("a long alias without spaces wraps on the account page", async ({ page }) => {
  const { type, currency } = await reference(page.request);
  const made = await api<{ id: number }>(page.request, "accounts", { name: "Wallet", alias: "A".repeat(50), account_type_id: type("transactional"),
    currencies: [{ currency_id: currency("MXN"), is_primary: true, opening_balance: "0" }] });
  await page.goto(`/accounts/${made.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await fitsTheScreen(page);
});

test.describe("on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "The bottom bar and the narrow lists are for phones");

  test("every label of the bottom bar is whole", async ({ page }) => {
    await page.goto("/dashboard");
    const labels = page.getByRole("navigation", { name: "Mobile navigation" }).locator(".MuiBottomNavigationAction-label");
    await expect(labels).toHaveCount(5);
    for (const label of await labels.all()) {
      const { lines, cut, right, screen } = await shape(label);
      expect({ label: await label.textContent(), lines, cut, inside: right <= screen }).toEqual({ label: await label.textContent(), lines: 1, cut: false, inside: true });
    }
  });

  test("an amount beside a long category name stays on one line", async ({ page }) => {
    const wallet = await account(page.request, "Wallet", { MXN: "0" });
    const { currency } = await reference(page.request);
    const name = "Subscriptions and memberships for the whole family";
    const category = await api<Category>(page.request, "categories", { name, type: "expense" });
    await api<TransactionResponse>(page.request, "transactions", { account_id: wallet.id, currency_id: currency("MXN"), type: "expense", amount: "99999.99",
      category_id: category.id, transaction_date: new Date().toISOString(), description: "Year" });
    await page.goto("/dashboard");
    const row = page.getByRole("link", { name }).locator("..");
    const amount = row.getByText(/99,999\.99/);
    await expect(amount).toBeVisible();
    expect((await shape(amount)).lines).toBe(1);
    await fitsTheScreen(page);
  });

  test("the bottom bar does not cover the Next button of a long list", async ({ page }) => {
    const wallet = await account(page.request, "Wallet", { MXN: "0" });
    const { currency, category } = await reference(page.request);
    for (let n = 0; n < 21; n += 1)
      await api(page.request, "transactions", { account_id: wallet.id, currency_id: currency("MXN"), type: "expense", amount: "1", category_id: category("expense"),
        transaction_date: new Date().toISOString(), description: `Coffee ${n}` });
    await page.goto("/transactions");
    const next = page.getByRole("button", { name: "Next", exact: true });
    await expect(next).toBeEnabled();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const [button, bar] = [await next.boundingBox(), await page.getByRole("navigation", { name: "Mobile navigation" }).boundingBox()];
    expect(button!.y + button!.height).toBeLessThanOrEqual(bar!.y);
  });
});
