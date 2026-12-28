import { expect, test, type Page } from "@playwright/test";
import type { AccountResponse, AccountType, Category, Currency, TransactionListEnvelope } from "../lib/api/models";
import type { WireCardSummary, WirePlan, WireStatement } from "../lib/credit-cards/wire";

const state = process.env.SPENDSENSE_E2E_STORAGE_STATE;
const allowWrites = process.env.SPENDSENSE_E2E_ALLOW_WRITES === "1";
const origin = process.env.SPENDSENSE_E2E_BASE_URL || "http://localhost:3000";
async function pickDate(page: Page, label: string, month: string, day: string) {
  await page.getByRole("button", { name: `Choose ${label.toLowerCase()}`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Month", exact: true }).selectOption(month);
  await dialog.getByRole("gridcell").filter({ hasText: new RegExp(`^${day}$`) }).click();
}
async function api<T>(page: Page, path: string, payload?: unknown): Promise<T> {
  const result = await page.request.fetch(`/api/backend/${path}`, {
    method: payload === undefined ? "GET" : "POST", data: payload,
    headers: { Origin: origin, ...(payload === undefined ? {} : { "Idempotency-Key": crypto.randomUUID() }) },
  });
  expect(result.ok(), `${path}: ${await result.text()}`).toBeTruthy();
  return (await result.json()).data as T;
}
// The form asks the API for the payment dates a moment after the last change, and cannot be saved before they arrive.
const paymentDates = (page: Page) => expect(page.getByRole("heading", { name: /^Next three billing cycles/ })).toBeVisible();

test.describe("credit cards against an authenticated isolated test API", () => {
  test.skip(!state || !allowWrites, "Requires dedicated test API, Auth0 storage state, flag enabled and explicit test writes opt-in.");
  test.use({ storageState: state || { cookies: [], origins: [] } });

  test("creates a card with a fixed monthly payment day", async ({page}) => {
    const types=await api<AccountType[]>(page,"account-types");
    const type=types.find((t)=>t.category==="credit")!;
    await page.goto("/accounts/new");
    await page.getByRole("combobox",{name:/Account type/}).selectOption(String(type.id));
    await page.getByRole("textbox",{name:/Card name/}).fill(`Fixed due day ${crypto.randomUUID()}`);
    await pickDate(page, "Statement closing date", "10", "20");
    await page.getByRole("radio",{name:"Day of the month",exact:true}).check();
    await pickDate(page, "Payment due date", "11", "5");
    await page.getByRole("combobox",{name:/Billing timezone/}).selectOption("America/Mexico_City");
    await paymentDates(page);
    await page.getByRole("button",{name:"Save card",exact:true}).click();
    await expect(page).toHaveURL(/\/accounts\/\d+$/);
    const id=new URL(page.url()).pathname.split("/").pop();
    const settings=await api<{due_rule:unknown;due_days_after_close:number|null}>(page,`accounts/${id}/credit-card-settings`);
    expect(settings.due_rule).toEqual({type:"day_of_month",day:5,month_offset:1});
    expect(settings.due_days_after_close).toBeNull();
  });

  test("creates a card, recovers a lost purchase response and reconciles financed spending", async ({ page }) => {
    const [types, currencies, categories] = await Promise.all([
      api<AccountType[]>(page, "account-types"), api<Currency[]>(page, "currencies"), api<Category[]>(page, "categories"),
    ]);
    const type = types.find((t) => t.category === "credit");
    const currency = currencies.find((c) => c.decimal_places === 2);
    // Other tests turn off the categories they add.
    const category = categories.find((c) => c.type === "expense" && c.is_system);
    expect(type).toBeDefined(); expect(currency).toBeDefined(); expect(category).toBeDefined();
    const name = `E2E card ${crypto.randomUUID()}`;
    await page.goto("/accounts/new");
    await page.getByLabel(/^Account type/).selectOption(String(type!.id));
    await page.getByLabel(/^Card name/).fill(name);
    await page.getByLabel(/^Card currency/).selectOption(String(currency!.id));
    await page.getByLabel("Credit limit (optional)", { exact: true }).fill("200");
    await pickDate(page, "Statement closing date", "10", "20");
    await page.getByRole("spinbutton", { name: "Days after closing", exact: true }).fill("20");
    await page.getByLabel(/^Billing timezone/).selectOption("America/Mexico_City");
    await paymentDates(page);
    await page.getByRole("button", { name: "Save card", exact: true }).click();
    await expect(page).toHaveURL(/\/accounts\/\d+$/);
    const cardId = Number(new URL(page.url()).pathname.split("/").pop());
    const card = await api<AccountResponse>(page, `accounts/${cardId}`);
    expect(card.currencies).toHaveLength(1);
    expect(Number(card.currencies[0]!.balance)).toBe(0);

    let discarded = false;
    const attempts: Array<{ key: string | undefined; body: string | null }> = [];
    await page.route("**/api/backend/transactions", async (route) => {
      const request = route.request();
      if (request.method() !== "POST") return route.continue();
      attempts.push({ key: request.headers()["idempotency-key"], body: request.postData() });
      if (!discarded) {
        discarded = true;
        const response = await route.fetch();
        expect(response.ok()).toBeTruthy();
        await route.abort("failed"); // Commit succeeded; browser loses its response.
      } else await route.continue();
    });
    await page.goto(`/transactions/new?account_id=${cardId}&type=expense`);
    await page.getByLabel(/Full purchase amount/).fill("100");
    await page.getByLabel(/^Description/).fill("Regular test purchase");
    await page.getByLabel(/^Category/).selectOption(String(category!.id));
    await page.getByRole("button", { name: "Save purchase", exact: true }).click();
    await page.getByRole("button", { name: "Retry original operation", exact: true }).click();
    await expect(page.getByText("Purchase saved. The full amount was recorded once as spending.")).toBeVisible();
    expect(attempts).toHaveLength(2);
    expect(attempts[1]).toEqual(attempts[0]);
    await page.unroute("**/api/backend/transactions");

    await page.goto(`/transactions/new?account_id=${cardId}&type=expense`);
    await page.getByLabel(/Full purchase amount/).fill("120");
    await page.getByLabel(/^Description/).fill("Financed test purchase");
    await page.getByLabel(/^Category/).selectOption(String(category!.id));
    await page.getByLabel("Purchase financing", { exact: true }).selectOption("installments");
    await page.getByLabel(/^Installment count/).fill("3");
    // An omitted first billing date uses the server's eligible period.
    await page.getByRole("button", { name: "Save purchase", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Go back", exact: true }).click();
    expect(Number((await api<WireCardSummary>(page, `accounts/${cardId}/credit-card-summary`)).total_debt)).toBe(100);
    await page.getByRole("button", { name: "Save purchase", exact: true }).click();
    await page.getByRole("button", { name: "Record anyway", exact: true }).click();
    await expect(page.getByText("Purchase saved. The full amount was recorded once as spending.")).toBeVisible();
    const summary = await api<WireCardSummary>(page, `accounts/${cardId}/credit-card-summary`);
    expect(Number(summary.total_debt)).toBe(220);
    expect(Number(summary.over_limit_amount)).toBe(20);
    const history = await page.request.get(`/api/backend/transactions?account_id=${cardId}`);
    const rows = await history.json() as TransactionListEnvelope;
    expect(rows.data.filter((t) => t.type === "expense")).toHaveLength(2);
    const plans = await api<WirePlan[]>(page, `accounts/${cardId}/installment-plans`);
    expect(plans).toHaveLength(1);
    const plan = await api<WirePlan>(page, `installment-plans/${plans[0]!.id}`);
    expect(plan.installments).toHaveLength(3);
    expect(plan.installments!.map((p) => Number(p.principal_amount))).toEqual([40, 40, 40]);
    const dashboard = await api<{ period_totals: Array<{ currency_id: number; expenses: string }> }>(page, `dashboard/summary?account_id=${cardId}`);
    expect(Number(dashboard.period_totals.find((t) => t.currency_id === currency!.id)!.expenses)).toBe(220);
    await page.goto(`/accounts/${cardId}/installments/${plan.id}`);
    await expect(page.getByRole("heading", { name: "Billing schedule" })).toBeVisible();
    await expect(page.getByText(/0 of 3 billed/)).toBeVisible();
  });

  test("closes an isolated historical draft, partially pays and allocates existing money", async ({ page }, testInfo) => {
    const suffix = testInfo.project.name === "mobile" ? "_MOBILE" : "";
    const card = Number(process.env[`SPENDSENSE_E2E_CARD_ID${suffix}`]);
    const id = Number(process.env[`SPENDSENSE_E2E_STATEMENT_ID${suffix}`]);
    const source = Number(process.env[`SPENDSENSE_E2E_SOURCE_ID${suffix}`]);
    test.skip(!card || !id || !source, "Seed an owned historical draft with a positive remainder and same-currency source in a disposable API database; supply its three IDs. Do not alter a production clock.");
    const draft = await api<WireStatement>(page, `statements/${id}`);
    expect(draft.account_id).toBe(card);
    expect(draft.status).toBe("draft");
    expect(draft.capabilities.close.allowed).toBe(true);
    expect(Number(draft.statement_total)).toBeGreaterThanOrEqual(2);
    await page.goto(`/accounts/${card}/statements/${id}`);
    await page.getByRole("button", { name: "Review statement closure", exact: true }).click();
    await page.getByRole("button", { name: "Close statement", exact: true }).click();
    await expect(page.getByText("Closed bill", { exact: true })).toBeVisible();
    const beforeSource = await api<AccountResponse>(page, `accounts/${source}`);
    const beforeCard = await api<AccountResponse>(page, `accounts/${card}`);
    const sourceBalance = Number(beforeSource.currencies.find((c) => c.currency_id === draft.currency_id)!.balance);
    const cardBalance = Number(beforeCard.currencies[0]!.balance);
    await page.getByRole("link", { name: "Record payment", exact: true }).click();
    await page.getByLabel("Source account", { exact: true }).selectOption(String(source));
    await page.getByLabel(/Payment amount/).fill("1");
    await page.getByRole("button", { name: "Review payment", exact: true }).click();
    await page.getByRole("button", { name: "Confirm payment", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/accounts/${card}/statements/${id}$`));
    const paid = await api<WireStatement>(page, `statements/${id}`);
    expect(Number(paid.remaining_payment)).toBe(Number(draft.statement_total) - 1);
    const transfer = await api<{ id: number }>(page, "transfers", {
      source_account_id: source, source_currency_id: draft.currency_id, source_amount: "1",
      destination_account_id: card, destination_currency_id: draft.currency_id,
      destination_amount: "1", exchange_rate: "1", transfer_date: new Date().toISOString(),
    });
    await page.reload();
    await page.getByRole("button", { name: "Allocate existing payment", exact: true }).click();
    await page.getByLabel("Existing payment", { exact: true }).selectOption(String(transfer.id));
    await page.getByLabel(/Amount to allocate/).fill("1");
    await page.getByRole("button", { name: "Review allocation", exact: true }).click();
    await page.getByRole("button", { name: "Confirm allocation", exact: true }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    const allocated = await api<WireStatement>(page, `statements/${id}`);
    expect(Number(allocated.remaining_payment)).toBe(Number(draft.statement_total) - 2);
    const afterSource = await api<AccountResponse>(page, `accounts/${source}`);
    const afterCard = await api<AccountResponse>(page, `accounts/${card}`);
    expect(Number(afterSource.currencies.find((c) => c.currency_id === draft.currency_id)!.balance)).toBe(sourceBalance - 2);
    expect(Number(afterCard.currencies[0]!.balance)).toBe(cardBalance + 2);
    if (Number(allocated.remaining_payment) > 0) {
      await page.goto(`/accounts/${card}/statements/${id}/payments/new`);
      await page.getByLabel("Source account", { exact: true }).selectOption(String(source));
      await page.getByRole("button", { name: "Review payment", exact: true }).click();
      await page.getByRole("button", { name: "Confirm payment", exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/accounts/${card}/statements/${id}$`));
    }
    const settled = await api<WireStatement>(page, `statements/${id}`);
    expect(settled.payment_status).toBe("paid");
    expect(Number(settled.remaining_payment)).toBe(0);

  });
});
