// Makes the accounts a scenario needs, through the real API, for the user that is signed in.
import type { APIRequestContext } from "@playwright/test";
import type { AccountResponse, AccountType, Category, Currency } from "../../lib/api/models";
import { api } from "./users";

/** The seeded types, currencies and categories, by what a test calls them. */
export async function reference(request: APIRequestContext) {
  const [types, currencies, categories] = await Promise.all([
    api<AccountType[]>(request, "account-types"), api<Currency[]>(request, "currencies"), api<Category[]>(request, "categories"),
  ]);
  return {
    type: (category: string) => types.find((one) => one.category === category)!.id,
    currency: (code: string) => currencies.find((one) => one.code === code)!.id,
    category: (kind: string) => categories.find((one) => one.type === kind && one.is_system)!.id,
  };
}

/** An account with these opening balances. The first currency is the primary one. */
export async function account(request: APIRequestContext, name: string, balances: Record<string, string>, category = "transactional") {
  const { type, currency } = await reference(request);
  return api<AccountResponse>(request, "accounts", {
    name, account_type_id: type(category),
    currencies: Object.entries(balances).map(([code, opening_balance], index) => ({ currency_id: currency(code), is_primary: index === 0, opening_balance })),
  });
}
