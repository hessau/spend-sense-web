// A form starts with a choice its own lists offer, and chooses nothing that the person must choose.
// Found by the test run of 2026-12-30 (cluster_b). Named like problems.spec.ts so that it only runs where the API can.
import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { account, reference } from "./support/make";
import { api } from "./support/users";

const select = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });

test("a transfer starts from a cash account when the first account is a card", async ({ page }) => {
  const { type, currency } = await reference(page.request);
  await api(page.request, "accounts", { name: "A card, first by name", account_type_id: type("credit"), currencies: [{ currency_id: currency("MXN"), is_primary: true }],
    credit_card_settings: { closing_day: 10, billing_timezone: "America/Mexico_City", credit_limit: "20000", due_rule: { type: "days_after_close", days: 20 } } });
  await account(page.request, "Wallet", { MXN: "100" });
  await page.goto("/transfers/new");
  await expect(select(page, "Source account")).toHaveText("Wallet");
});

test("a new account starts as an everyday one with no currency chosen, and the first one ticked is the primary", async ({ page }) => {
  await page.goto("/accounts/new");
  await expect(page.getByRole("combobox", { name: /Account type/ }).locator("option:checked")).toHaveText("Transactional");
  for (const box of await page.getByRole("checkbox").all()) await expect(box).not.toBeChecked();
  await page.getByRole("textbox", { name: "Account name", exact: true }).fill("Everyday");

  // Without a currency the form says what is missing.
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("Choose at least one currency and one primary currency.")).toBeVisible();

  await page.getByRole("checkbox", { name: /^MXN/ }).check();
  await expect(select(page, "Primary currency")).toHaveText("MXN");
  const balance = page.getByRole("textbox", { name: "MXN opening balance", exact: true });
  await balance.fill("1,500.25");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(balance).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/no commas or spaces/).first()).toBeVisible();

  await balance.fill("1500.25");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Everyday" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText(/MXN\s*1,500\.25/).first()).toBeVisible();
  await expect(page.getByText(/EUR/)).toHaveCount(0);
});
