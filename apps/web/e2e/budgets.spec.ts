import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { BudgetSettings, MonthBudget } from "../features/budgets/api/models";
import type { AccountResponse, AccountType, Category, Currency } from "../lib/api/models";

const origin = process.env.SPENDSENSE_E2E_BASE_URL || "http://localhost:3000";
const state = process.env.SPENDSENSE_E2E_STORAGE_STATE;
const allowWrites = process.env.SPENDSENSE_E2E_ALLOW_WRITES === "1";
const unique = (label: string) => `E2E ${label} ${Date.now()} ${Math.random().toString(36).slice(2, 7)}`;
async function api<T>(page: Page, path: string, input?: unknown, key?: string) {
  const response = await page.request.fetch(`/api/backend/${path}`, {
    method: input === undefined ? "GET" : "POST", data: input, headers: { Origin: origin, ...(key ? { "Idempotency-Key": key } : {}) },
  });
  expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
  return (await response.json()).data as T;
}

test.skip(!state || !allowWrites, "Configure a test user's storage state and allow writes to a dedicated test environment.");
test.use({ storageState: state || { cookies: [], origins: [] }, timezoneId: "America/Mexico_City" });

// Setup happens once for each user and starting once a month, so later runs begin where the user is.
// Other tests can use the same user at the same time: when one of them gets there first, look again.
async function openMonth(page: Page, account: AccountResponse) {
  const roles = page.getByRole("group", { name: /^Role of/ });
  const own = page.getByRole("group", { name: `Role of ${account.name}` }).getByRole("radio", { name: "Available" });
  const start = page.getByRole("button", { name: /^Start (budgeting|this month)$/ });
  await expect(async () => {
    await page.goto("/budgets");
    await own.check({ timeout: 10_000 });
    if (await start.isVisible()) {
      if (await start.innerText() === "Start this month") await expect(page.getByText("Forecast · not saved")).toBeVisible();
      for (const role of await roles.all())
        if (!await role.getByRole("radio", { checked: true }).count()) await role.getByRole("radio", { name: "Reserve" }).check();
      await start.click();
    } else {
      const save = page.getByRole("button", { name: `Save role of ${account.name}` });
      if (await save.isVisible()) await save.click();
    }
    await expect.poll(async () => {
      const { current_month } = await api<BudgetSettings>(page, "budget-settings");
      if (!current_month) return undefined;
      const month = await api<MonthBudget>(page, `budgets/${current_month}`);
      return month.saved && month.accounts.find(({ account_id }) => account_id === account.id)?.role;
    }, { timeout: 5_000 }).toBe("available");
  }).toPass({ timeout: 60_000 });
  await expect(page.getByRole("region", { name: "Expenses" })).toBeVisible();
  await expect(own).toBeChecked();
}

async function newAccount(page: Page) {
  const currency = (await api<Currency[]>(page, "currencies"))[0]!;
  const type = (await api<AccountType[]>(page, "account-types")).find((t) => t.category === "transactional")!;
  const account = await api<AccountResponse>(page, "accounts", {
    name: unique("budget"), account_type_id: type.id,
    currencies: [{ currency_id: currency.id, is_primary: true, opening_balance: "5000" }],
  });
  return { account, currency };
}

test("starts the month, then adds, excludes, edits and removes an expense", async ({ page }) => {
  test.slow();
  // Other tests turn off the categories they add.
  const category = (await api<Category[]>(page, "categories")).find((c) => c.type === "expense" && c.is_system)!;
  const { account, currency } = await newAccount(page);
  try {
    await openMonth(page, account);
    const expense = unique("rent");
    const listed = page.getByRole("heading", { name: expense, exact: true });
    const projected = page.getByRole("region", { name: `Figures in ${currency.code}` }).getByRole("definition").first();

    // The last month the page received. Other tests can change its total too, so compare the page with
    // what the API sent, not with an earlier total.
    let sent: MonthBudget | undefined;
    page.on("response", async (response) => {
      if (/\/budgets\/\d{4}-\d{2}$/.test(response.url()) && response.ok()) sent = (await response.json()).data as MonthBudget;
    });
    const shows = (item: { amount: number; included: boolean } | undefined) => expect(async () => {
      const received = sent?.items.find(({ name }) => name === expense);
      expect(received && { amount: Number(received.amount), included: received.included }).toEqual(item);
      const total = sent?.figures.find(({ currency_id }) => currency_id === currency.id)?.projected_money_left;
      expect(Number((await projected.innerText()).replace(/[^\d.-]/g, ""))).toBe(Number(total));
    }).toPass({ timeout: 15_000 });

    // The API saves the item, but its answer never arrives.
    await page.route("**/api/backend/budget-templates", async (route) => {
      await route.fetch();
      await route.abort();
    }, { times: 1 });
    await page.getByRole("button", { name: "Add expense" }).click();
    const dialog = page.getByRole("dialog", { name: "Add expense" });
    await dialog.getByLabel("Name").fill(expense);
    await dialog.getByLabel("Category").selectOption({ label: category.name });
    await dialog.getByLabel("Currency").selectOption({ label: currency.code });
    await dialog.getByLabel("Amount").fill("1200");
    await dialog.getByLabel("Repeats").selectOption("Every month");
    await dialog.getByLabel("Day").selectOption("15");
    await dialog.getByRole("button", { name: "Save" }).click();
    await dialog.getByRole("button", { name: "Retry original request" }).click();
    await expect(listed).toHaveCount(1);
    await shows({ amount: 1200, included: true });
    expect(sent!.items.find(({ name }) => name === expense)!.repeats?.day).toBe(15);

    await page.getByRole("button", { name: `Exclude ${expense}` }).click();
    await shows({ amount: 1200, included: false });
    await expect(listed).toBeVisible();
    await page.getByRole("button", { name: `Include ${expense}` }).click();
    await shows({ amount: 1200, included: true });

    await page.getByRole("button", { name: `Edit ${expense}` }).click();
    await page.getByRole("dialog", { name: `Edit ${expense}` }).getByLabel("Amount").fill("1300.50");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await shows({ amount: 1300.5, included: true });
    await expect(page.getByRole("region", { name: "Expenses" })).toContainText("1,300.50");

    await page.getByRole("button", { name: `Remove ${expense}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "From now on" }).click();
    await expect(listed).toHaveCount(0);
    await shows(undefined);
    // On a phone too, nothing is wider than the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await api(page, `accounts/${account.id}/close`, {});
  }
});

test("pays a planned expense with a new transaction, then moves the link", async ({ page }) => {
  test.slow();
  const category = (await api<Category[]>(page, "categories")).find((c) => c.type === "expense" && c.is_system)!;
  const { account, currency } = await newAccount(page);
  try {
    await openMonth(page, account);
    const { current_month: month } = await api<BudgetSettings>(page, "budget-settings");
    const name = unique("bill");
    await api(page, `budgets/${month}/items`, {
      type: "expense", name, category_id: category.id, currency_id: currency.id, amount: "1200", expected_date: `${month}-15`,
    }, randomUUID());
    // Other tests can use the same user at the same time, so look only at this item.
    const saved = async () => {
      const { status, linked_amount, unpaid_amount } = (await api<MonthBudget>(page, `budgets/${month}`)).items.find((item) => item.name === name)!;
      return { status, linked: Number(linked_amount), unpaid: Number(unpaid_amount) };
    };

    await page.getByRole("link", { name: "Budget", exact: true }).click();
    await page.getByRole("link", { name: `Record payment for ${name}` }).click();
    await expect(page.getByText(`linked to “${name}”`)).toBeVisible();
    await expect(page.getByLabel("Amount")).toHaveValue(/^1200(\.0+)?$/);
    await page.getByRole("combobox", { name: "Account" }).click();
    await page.getByRole("option", { name: account.name }).click();
    // The API saves both, but its answer never arrives.
    await page.route("**/api/backend/transactions", async (route) => {
      await route.fetch();
      await route.abort();
    }, { times: 1 });
    await page.getByRole("button", { name: "Save transaction" }).click();
    await page.getByRole("button", { name: "Retry original request" }).click();
    await expect(page).toHaveURL(/\/budgets$/);
    const payments = page.getByRole("list", { name: `Transactions for ${name}` });
    await expect(payments.getByRole("listitem")).toHaveCount(1);
    expect(await saved()).toEqual({ status: "paid", linked: 1200, unpaid: 0 });

    await payments.getByRole("link", { name }).click();
    await page.getByRole("button", { name: new RegExp(`^Unlink ${name} \\(`) }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
    await expect(page.getByText("Not linked to a planned item.")).toBeVisible();
    expect(await saved()).toEqual({ status: "unpaid", linked: 0, unpaid: 1200 });

    await page.goto("/budgets");
    await page.getByRole("button", { name: `Link a transaction to ${name}` }).click();
    const dialog = page.getByRole("dialog", { name: `Link a transaction to ${name}` });
    await dialog.getByRole("radio", { name }).click();
    await dialog.getByLabel("Amount to link").fill("500");
    await dialog.getByRole("button", { name: "Link", exact: true }).click();
    await expect(payments).toContainText("500.00");
    expect(await saved()).toEqual({ status: "partially_paid", linked: 500, unpaid: 700 });

    // The same payment, now as the last one.
    await payments.getByRole("button", { name: /^Unlink/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
    await expect(payments).toHaveCount(0);
    await page.getByRole("button", { name: `Link a transaction to ${name}` }).click();
    await dialog.getByRole("radio", { name }).click();
    await dialog.getByLabel("Amount to link").fill("500");
    await dialog.getByRole("checkbox", { name: "This is the final payment" }).check();
    await dialog.getByRole("button", { name: "Link", exact: true }).click();
    await expect(payments).toContainText("Final payment");
    expect(await saved()).toEqual({ status: "paid", linked: 500, unpaid: 0 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: `Remove ${name}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
  } finally {
    await api(page, `accounts/${account.id}/close`, {});
  }
});

test("looks at the months around this one and plans a purchase", async ({ page }) => {
  test.slow();
  const { account, currency } = await newAccount(page);
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  try {
    await openMonth(page, account);
    await page.getByRole("link", { name: "Next months" }).click();
    const months = page.getByRole("region", { name: `Next months in ${currency.code}` });
    await expect(months.getByRole("heading", { level: 3 })).toHaveCount(6);
    await fits();

    await page.getByRole("link", { name: "Back to this month" }).click();
    await page.getByRole("link", { name: "Past months" }).click();
    await expect(page.getByLabel("Month").or(page.getByText(/There are no past months yet/))).toBeVisible();
    await fits();

    await page.getByRole("link", { name: "Back to this month" }).click();
    await page.getByRole("link", { name: "Plan a purchase" }).click();
    await page.getByLabel("Price").fill("100");
    await page.getByLabel("Currency").selectOption({ label: currency.code });
    await page.getByLabel("Monthly payments").fill("3");
    await page.getByRole("button", { name: "Check" }).click();
    const left = page.getByRole("region", { name: "Money left each month" });
    await expect(left.getByRole("heading", { level: 3 })).toHaveCount(7);
    await expect(left.getByRole("definition").first()).toContainText("33.34");
    await fits();
  } finally {
    await api(page, `accounts/${account.id}/close`, {});
  }
});
