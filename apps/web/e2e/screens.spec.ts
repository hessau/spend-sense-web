// Every screen opens on the real API, on desktop and on a phone, with data and for a user who has nothing yet.
import { readFileSync } from "node:fs";
import { expect, fitsTheScreen, test } from "./support/test";
import { stack } from "./support/stack";
import type { Samples } from "./users.setup";

const screens: [path: string, heading: string | RegExp][] = [
  ["/dashboard", "Dashboard"],
  ["/accounts", "Accounts"],
  ["/accounts/new", "Add account"],
  ["/accounts/:wallet", "Wallet"],
  ["/accounts/:savings", /^A savings account/],
  ["/accounts/:wallet/edit", "Edit account"],
  ["/accounts/:card", "Visa"],
  ["/accounts/:oldCard/statements", "Statements"],
  ["/accounts/:oldCard/statements/:statement", /^Statement \d+$/],
  ["/accounts/:oldCard/statements/:statement/payments/new", "Record card payment"],
  ["/accounts/:card/installments", "Installment plans"],
  ["/accounts/:card/installments/:plan", "Laptop"],
  ["/transactions", "Transactions"],
  ["/transactions/new", "Add transaction"],
  ["/transactions/:market", "Transaction details"],
  ["/transactions/:transfer", "Transfer details"],
  ["/transfers/new", "Transfer between accounts"],
  ["/categories", "Categories"],
  ["/budgets", "Budget"],
  ["/budgets/outlook", "Next months"],
  ["/budgets/past", "Past months"],
  ["/budgets/purchase", "Plan a purchase"],
  ["/budgets/repeating", "Repeating items"],
  ["/settings", "Your profile"],
];
const samples = () => JSON.parse(readFileSync(stack.files.samples, "utf8")) as Samples;

test.describe("with data", () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
    await context.addCookies(JSON.parse(readFileSync(samples().session, "utf8")).cookies);
  });
  for (const [path, heading] of screens)
    test(`${path} opens and fits the screen`, async ({ page }) => {
      const ids = samples() as unknown as Record<string, string>;
      await page.goto(path.replace(/:(\w+)/g, (_, name: string) => ids[name]!));
      await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(page.getByText("Loading your financial information…")).toHaveCount(0);
      await expect(page.getByRole("main").getByRole("alert").filter({ hasText: /unavailable|incomplete|went wrong|lost/i })).toHaveCount(0);
      await fitsTheScreen(page);
    });
});

for (const path of ["/dashboard", "/accounts", "/transactions", "/categories", "/budgets"])
  test(`${path} works for a user who has nothing yet`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Loading your financial information…")).toHaveCount(0);
    await fitsTheScreen(page);
  });

test("a user cannot open or list what belongs to another user", async ({ page }) => {
  const { wallet, market, statement } = samples();
  for (const path of [`accounts/${wallet}`, `transactions/${market}`, `statements/${statement}`])
    expect((await page.request.get(`/api/backend/${path}`)).status(), path).toBe(404);
  expect((await (await page.request.get("/api/backend/accounts")).json()).data).toEqual([]);
  await page.goto(`/accounts/${wallet}`);
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(page.getByText("Wallet")).toHaveCount(0);
});
