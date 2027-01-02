import { expect, test, type Page } from "@playwright/test";
import type {
  AccountResponse,
  AccountType,
  Category,
  Currency,
} from "../lib/api/models";
const origin = process.env.SPENDSENSE_E2E_BASE_URL || "http://localhost:3000";
const state = process.env.SPENDSENSE_E2E_STORAGE_STATE;
const allowWrites = process.env.SPENDSENSE_E2E_ALLOW_WRITES === "1";
const name = (label: string) =>
  `E2E ${label} ${Date.now()} ${Math.random().toString(36).slice(2, 7)}`;
async function api<T>(page: Page, path: string, input?: unknown) {
  const response = await page.request.fetch(`/api/backend/${path}`, {
    method: input === undefined ? "GET" : "POST",
    data: input,
    headers: { Origin: origin },
  });
  expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
  return (await response.json()).data as T;
}
async function choose(page: Page, label: string, option: string) {
  const field = page.getByRole("combobox", { name: label, exact: true });
  if (await field.evaluate((element) => element.tagName === "SELECT")) {
    await field.selectOption({ label: option });
  } else {
    await field.click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
}
async function reference(page: Page) {
  const currencies = await api<Currency[]>(page, "currencies");
  const types = await api<AccountType[]>(page, "account-types");
  expect(currencies.length).toBeGreaterThan(0);
  expect(types.length).toBeGreaterThan(0);
  const type = types.find((t) => ["transactional", "savings"].includes(t.category));
  expect(type).toBeDefined();
  return { currency: currencies[0]!, type: type! };
}
async function account(page: Page, label: string) {
  const { currency, type } = await reference(page);
  return api<AccountResponse>(page, "accounts", {
    name: name(label),
    account_type_id: type.id,
    currencies: [
      { currency_id: currency.id, is_primary: true, opening_balance: "100" },
    ],
  });
}
async function close(page: Page, id: number) {
  await api(page, `accounts/${id}/close`, {});
}

test("anonymous finance navigation requires login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "A clearer view of your money." }),
  ).toBeVisible();
  expect((await page.request.get("/api/backend/accounts")).status()).toBe(401);
});

// A protected address answers with a redirect, not 200 and a marker in the body: a 200 can be
// cached and handed to someone else, and a visitor without JavaScript would wait on a blank page.
test("a signed-out visitor is redirected, not sent a page that redirects itself", async ({ page }) => {
  for (const path of ["/dashboard", "/accounts", "/budgets", "/settings", "/transactions/new"]) {
    const answer = await page.request.get(path, { maxRedirects: 0 });
    expect(answer.status(), path).toBe(307);
    expect(answer.headers()["location"], path).toMatch(/\/login$/);
    expect(answer.headers()["cache-control"], path).toContain("no-store");
    expect(await answer.text(), path).not.toContain("__next-page-redirect");
  }
});

test.describe("authenticated finance workflows against a dedicated test API", () => {
  test.skip(
    !state || !allowWrites,
    "Configure an Auth0 test storage state and explicitly allow writes to a dedicated test environment.",
  );
  test.use({ storageState: state || { cookies: [], origins: [] } });
  test("creates an account and displays its opening balance", async ({
    page,
  }) => {
    const { currency } = await reference(page);
    const label = name("account");
    await page.goto("/accounts/new");
    await page.getByRole("textbox", { name: "Account name", exact: true }).fill(label);
    const checkbox = page.getByRole("checkbox", {
      name: `${currency.code} — ${currency.name}`,
      exact: true,
    });
    await checkbox.check();
    await page
      .getByRole("textbox", { name: `${currency.code} opening balance`, exact: true })
      .fill("-25");
    await page
      .getByRole("button", { name: "Save account", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: label, exact: true }),
    ).toBeVisible();
    const id = Number(new URL(page.url()).pathname.split("/").at(-1));
    try {
      const saved = await api<AccountResponse>(page, `accounts/${id}`);
      expect(
        saved.currencies.find((c) => c.currency_id === currency.id)?.balance.replace(/\.0+$/, ""),
      ).toBe("-25");
    } finally {
      await close(page, id);
    }
  });
  test("creates, edits and deletes an expense and reconciles its balance", async ({
    page,
  }) => {
    const a = await account(page, "expense");
    const c = a.currencies[0]!;
    const description = name("expense");
    const category = await api<Category>(page, "categories", {
      name: name("category"),
      type: "expense",
    });
    try {
      await page.goto(`/transactions/new?account_id=${a.id}`);
      await page.getByRole("textbox", { name: "Amount", exact: true }).fill("12");
      await choose(page, "Category", category.name);
      await page.getByRole("textbox", { name: "Description", exact: true }).fill(description);
      await page
        .getByRole("button", { name: "Save transaction", exact: true })
        .click();
      await page.getByRole("link", { name: description, exact: true }).click();
      await page
        .getByRole("button", { name: "Edit transaction", exact: true })
        .click();
      await page.getByRole("textbox", { name: "Amount", exact: true }).fill("15");
      await page
        .getByRole("button", { name: "Save transaction", exact: true })
        .click();
      await expect
        .poll(
          async () =>
            (
              await api<AccountResponse>(page, `accounts/${a.id}`)
            ).currencies.find((p) => p.currency_id === c.currency_id)?.balance.replace(/\.0+$/, ""),
        )
        .toBe("85");
      await page.getByRole("link", { name: description, exact: true }).click();
      await page
        .getByRole("button", { name: "Delete transaction", exact: true })
        .click();
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect
        .poll(
          async () =>
            (
              await api<AccountResponse>(page, `accounts/${a.id}`)
            ).currencies.find((p) => p.currency_id === c.currency_id)?.balance.replace(/\.0+$/, ""),
        )
        .toBe("100");
    } finally {
      await api(page, `categories/${category.id}/deactivate`, {});
      await close(page, a.id);
    }
  });
  test("records a transfer and deletes both movements from its details", async ({
    page,
  }) => {
    const source = await account(page, "source");
    const destination = await account(page, "destination");
    const description = name("transfer");
    try {
      await page.goto(`/transfers/new?account_id=${source.id}`);
      await choose(page, "Destination account", destination.name);
      await page.getByRole("textbox", { name: "Source amount", exact: true }).fill("20");
      await page
        .getByLabel("Description (optional)", { exact: true })
        .fill(description);
      await page
        .getByRole("button", { name: "Review transfer", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Confirm transfer", exact: true })
        .click();
      await page
        .getByRole("link", { name: description, exact: true })
        .first()
        .click();
      await expect(
        page.getByRole("heading", { name: "Transfer details", exact: true }),
      ).toBeVisible();
      expect(
        (await api<AccountResponse>(page, `accounts/${source.id}`))
          .currencies[0]?.balance.replace(/\.0+$/, ""),
      ).toBe("80");
      expect(
        (await api<AccountResponse>(page, `accounts/${destination.id}`))
          .currencies[0]?.balance.replace(/\.0+$/, ""),
      ).toBe("120");
      await page
        .getByRole("button", { name: "Delete transfer", exact: true })
        .click();
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect
        .poll(
          async () =>
            (await api<AccountResponse>(page, `accounts/${source.id}`))
              .currencies[0]?.balance.replace(/\.0+$/, ""),
        )
        .toBe("100");
      expect(
        (await api<AccountResponse>(page, `accounts/${destination.id}`))
          .currencies[0]?.balance.replace(/\.0+$/, ""),
      ).toBe("100");
    } finally {
      await close(page, source.id);
      await close(page, destination.id);
    }
  });
});

test.describe("first-user onboarding", () => {
  const pendingState = process.env.SPENDSENSE_E2E_PENDING_STORAGE_STATE;
  test.skip(
    !pendingState || !allowWrites,
    "Use a fresh pending Auth0 test user for each project/run.",
  );
  test.use({ storageState: pendingState || { cookies: [], origins: [] } });
  test("completes the profile before creating the first account", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop",
      "Profile completion consumes the fresh pending user; run it once on desktop.",
    );
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/onboarding$/);
    await page
      .getByRole("textbox", { name: "Username", exact: true })
      .fill(`e2e_${Date.now()}`);
    await page.getByRole("textbox", { name: "First name", exact: true }).fill("Test");
    await page.getByRole("textbox", { name: "Last name", exact: true }).fill("User");
    await page
      .getByRole("button", { name: "Complete profile", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "Create your first account",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("textbox", { name: "Account name", exact: true })
      .fill(name("onboarding"));
    const next = page.getByRole("button", { name: "Continue", exact: true });
    await next.click();
    await expect(page.getByRole("heading", { name: "Currencies and opening balances", exact: true })).toBeVisible();
    // No currency is chosen for the person, so they choose one.
    await page.getByRole("checkbox", { name: /^MXN/ }).check();
    await next.click();
    await expect(page.getByRole("heading", { name: "Review your account", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: "Dashboard", exact: true }),
    ).toBeVisible();
  });
});
