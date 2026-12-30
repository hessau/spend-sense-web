// Makes the users that the tests share, through the real API. The database is new for every run.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import type { AccountResponse, AccountType, Category, Currency, TransactionResponse, TransferResponse } from "../lib/api/models";
import type { WirePlan, WireStatement } from "../lib/credit-cards/wire";
import { stack } from "./support/stack";
import { api, completeProfile, signInNewUser } from "./support/users";

const longName = "A savings account with a really long name to see how it wraps";

/** Past card statements cannot be made through the API, so its project has a helper that adds them. */
function addPastStatements(userId: number) {
  const output = execFileSync(
    "cargo",
    ["test", "--locked", "--target-dir", "target/e2e", "-p", "spendsense-postgres", "--test", "statement_payments", "seed_authenticated_browser_fixtures", "--", "--ignored", "--exact", "--nocapture"],
    { cwd: stack.apiDir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, SPENDSENSE_E2E_ALLOW_WRITES: "1", SPENDSENSE_E2E_DATABASE_URL: stack.databaseURL, SPENDSENSE_E2E_USER_ID: String(userId) } },
  );
  const ids = Object.fromEntries([...output.matchAll(/(SPENDSENSE_E2E_\w+_ID\w*)=(\d+)/g)].map((match) => [match[1]!, match[2]!]));
  expect(Object.keys(ids), "The API project's helper must report the IDs it made").toHaveLength(6);
  return ids;
}

async function fillAccounts(request: APIRequestContext, past: Record<string, string>) {
  const [types, currencies, categories, listed] = await Promise.all([
    api<AccountType[]>(request, "account-types"), api<Currency[]>(request, "currencies"), api<Category[]>(request, "categories"), api<AccountResponse[]>(request, "accounts"),
  ]);
  const type = (category: string) => types.find((one) => one.category === category)!.id;
  const currency = (code: string) => currencies.find((one) => one.code === code)!.id;
  const category = (kind: string) => categories.find((one) => one.type === kind && one.is_system)!.id;
  const mxn = currency("MXN");
  const now = new Date().toISOString();
  const add = (body: object) => api<TransactionResponse>(request, "transactions", { currency_id: mxn, transaction_date: now, ...body });

  const wallet = await api<AccountResponse>(request, "accounts", { name: "Wallet", account_type_id: type("transactional"), currencies: [
    { currency_id: mxn, is_primary: true, opening_balance: "20000" }, { currency_id: currency("USD"), is_primary: false, opening_balance: "150.50" },
  ] });
  const savings = await api<AccountResponse>(request, "accounts", { name: longName, account_type_id: type("savings"), currencies: [{ currency_id: mxn, is_primary: true, opening_balance: "1234567.89" }] });
  const card = await api<AccountResponse>(request, "accounts", { name: "Visa", account_type_id: type("credit"), currencies: [{ currency_id: mxn, is_primary: true }],
    credit_card_settings: { closing_day: 10, billing_timezone: "America/Mexico_City", credit_limit: "20000", due_rule: { type: "days_after_close", days: 20 } } });
  const settings = await api<{ version: number }>(request, `accounts/${card.id}/credit-card-settings`);

  await add({ account_id: wallet.id, type: "income", amount: "25000", category_id: category("income"), description: "Pay" });
  const market = await add({ account_id: wallet.id, type: "expense", amount: "350.75", category_id: category("expense"), description: "Market" });
  await add({ account_id: card.id, type: "expense", amount: "12000", category_id: category("expense"), description: "Laptop", installment_plan: { installment_count: 12, expected_settings_version: settings.version } });
  const transfer = await api<TransferResponse>(request, "transfers", { source_account_id: wallet.id, source_currency_id: mxn, source_amount: "500", destination_account_id: savings.id,
    destination_currency_id: mxn, destination_amount: "500", exchange_rate: "1", transfer_date: now, description: "To savings" });
  const [plan] = await api<WirePlan[]>(request, `accounts/${card.id}/installment-plans`);

  const oldCard = past.SPENDSENSE_E2E_CARD_ID!;
  const statement = past.SPENDSENSE_E2E_STATEMENT_ID!;
  const { version } = await api<WireStatement>(request, `statements/${statement}`);
  await api(request, `statements/${statement}/close`, { expected_version: version });
  await api(request, `statements/${statement}/payments`, { source_account_id: Number(past.SPENDSENSE_E2E_SOURCE_ID), amount: "40", transfer_date: now });

  const cash = [...listed.filter((one) => one.category !== "credit"), wallet, savings];
  await api(request, "budget-settings", { timezone: "America/Mexico_City", account_roles: cash.map(({ id }) => ({ account_id: id, role: id === wallet.id ? "available" : "reserve" })) });
  const { current_month: month } = await api<{ current_month: string }>(request, "budget-settings");
  await api(request, "budget-templates", { add_to_month: month, template: { type: "expense", name: "Rent", category_id: category("expense"), currency_id: mxn, amount: "8000", every: "month", day: 28 } });
  return { wallet: wallet.id, savings: savings.id, card: card.id, market: market.id, transfer: transfer.source_transaction_id, plan: plan!.id, oldCard, statement };
}
export type Samples = Awaited<ReturnType<typeof fillAccounts>> & { past: Record<string, string>; session: string };

test("makes the users that the tests share", async ({ browser }) => {
  test.setTimeout(300_000);
  // One user for the tests that write, one that has not completed its profile, and one with a bit of everything to look at.
  const [shared, pending, sample] = [await browser.newContext(), await browser.newContext(), await browser.newContext()];
  for (const context of [shared, pending, sample]) await signInNewUser(context);

  const past = addPastStatements(await completeProfile(shared.request));
  const samples = await fillAccounts(sample.request, addPastStatements(await completeProfile(sample.request)));
  await shared.storageState({ path: stack.files.session });
  await pending.storageState({ path: stack.files.pending });
  const session = stack.files.samples.replace(/\.json$/, "-session.json");
  await sample.storageState({ path: session });
  writeFileSync(stack.files.samples, JSON.stringify({ ...samples, past, session } satisfies Samples));
  for (const context of [shared, pending, sample]) await context.close();
});
