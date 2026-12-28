import { expect, test, type Page } from "@playwright/test";
import type { BudgetSettings, MonthBudget } from "../features/budgets/api/models";
import type { AccountResponse, AccountType, Category, Currency } from "../lib/api/models";

const origin = process.env.SPENDSENSE_E2E_BASE_URL || "http://localhost:3000";
const state = process.env.SPENDSENSE_E2E_STORAGE_STATE;
const allowWrites = process.env.SPENDSENSE_E2E_ALLOW_WRITES === "1";
const unique = (label: string) => `E2E ${label} ${Date.now()} ${Math.random().toString(36).slice(2, 7)}`;
async function api<T>(page: Page, path: string, input?: unknown) {
  const response = await page.request.fetch(`/api/backend/${path}`, {
    method: input === undefined ? "GET" : "POST", data: input, headers: { Origin: origin },
  });
  expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
  return (await response.json()).data as T;
}

test.skip(!state || !allowWrites, "Configure a test user's storage state and allow writes to a dedicated test environment.");
test.use({ storageState: state || { cookies: [], origins: [] }, timezoneId: "America/Mexico_City" });

// Setup happens once for each user and starting once a month. Later runs begin where the user is.
async function openMonth(page: Page, account: AccountResponse) {
  const settings = await api<BudgetSettings>(page, "budget-settings");
  const month = settings.current_month && await api<MonthBudget>(page, `budgets/${settings.current_month}`);
  await page.goto("/budgets");
  const role = page.getByRole("combobox", { name: `Role of ${account.name}` });
  await role.selectOption("available");
  if (month && month.saved) {
    await page.getByRole("button", { name: `Save role of ${account.name}` }).click();
    await expect(page.getByRole("button", { name: `Save role of ${account.name}` })).toBeHidden();
  } else {
    if (month) await expect(page.getByText("Forecast · not saved")).toBeVisible();
    for (const other of await page.getByRole("combobox", { name: /^Role of/ }).all())
      if (!await other.inputValue()) await other.selectOption("reserve");
    await page.getByRole("button", { name: month ? "Start this month" : "Start budgeting" }).click();
  }
  await expect(page.getByRole("region", { name: "Expenses" })).toBeVisible();
  await expect(role).toHaveValue("available");
}

test("starts the month, then adds, excludes, edits and removes an expense", async ({ page }) => {
  const currency = (await api<Currency[]>(page, "currencies"))[0]!;
  const type = (await api<AccountType[]>(page, "account-types")).find((t) => t.category === "transactional")!;
  const category = (await api<Category[]>(page, "categories")).find((c) => c.type === "expense" && c.status === "active")!;
  const account = await api<AccountResponse>(page, "accounts", {
    name: unique("budget"), account_type_id: type.id,
    currencies: [{ currency_id: currency.id, is_primary: true, opening_balance: "5000" }],
  });
  try {
    await openMonth(page, account);
    const projected = page.getByRole("region", { name: `Figures in ${currency.code}` }).getByRole("definition").first();
    const before = await projected.innerText();
    const expense = unique("rent");
    const listed = page.getByRole("heading", { name: expense, exact: true });

    // The API saves the item, but its answer never arrives.
    await page.route("**/api/backend/budgets/*/items", async (route) => {
      await route.fetch();
      await route.abort();
    }, { times: 1 });
    await page.getByRole("button", { name: "Add expense" }).click();
    const dialog = page.getByRole("dialog", { name: "Add expense" });
    await dialog.getByLabel("Name").fill(expense);
    await dialog.getByLabel("Category").selectOption({ label: category.name });
    await dialog.getByLabel("Currency").selectOption({ label: currency.code });
    await dialog.getByLabel("Amount").fill("1200");
    await dialog.getByRole("button", { name: "Choose expected date" }).click();
    await page.getByRole("gridcell", { name: /^15 / }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await dialog.getByRole("button", { name: "Retry original request" }).click();
    await expect(listed).toHaveCount(1);
    await expect(projected).not.toHaveText(before);

    await page.getByRole("button", { name: `Exclude ${expense}` }).click();
    await expect(projected).toHaveText(before);
    await expect(listed).toBeVisible();
    await page.getByRole("button", { name: `Include ${expense}` }).click();
    await expect(projected).not.toHaveText(before);

    await page.getByRole("button", { name: `Edit ${expense}` }).click();
    await page.getByRole("dialog", { name: `Edit ${expense}` }).getByLabel("Amount").fill("1300.50");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("region", { name: "Expenses" })).toContainText("1,300.50");

    await page.getByRole("button", { name: `Remove ${expense}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
    await expect(listed).toHaveCount(0);
    await expect(projected).toHaveText(before);
    // On a phone too, nothing is wider than the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await api(page, `accounts/${account.id}/close`, {});
  }
});
