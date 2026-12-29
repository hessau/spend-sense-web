import type { Category } from "./api/models";

export type PlannedItem = { id: number; name: string; type: "income" | "expense"; amount: string; currency_id: number; category_id: number };

/** The page that records a transaction for a planned budget item, already filled in. It suggests an account marked Available. */
export function recordHref(item: PlannedItem, accounts: { account_id: number; role: string | null }[] = []) {
  const { id, name, ...fields } = item;
  return `/transactions/new?${new URLSearchParams({
    budget_item_id: String(id), description: name, type: fields.type, amount: fields.amount,
    currency_id: String(fields.currency_id), category_id: String(fields.category_id),
    accounts: accounts.filter(({ role }) => role === "available").map(({ account_id }) => account_id).join(), returnTo: "/budgets",
  })}`;
}

/** Reads what recordHref wrote. The API checks that the item exists and fits. */
export function plannedItem(params: Pick<URLSearchParams, "get">, categories: Category[]) {
  const id = Number(params.get("budget_item_id"));
  if (!Number.isSafeInteger(id) || id <= 0) return undefined;
  const category = categories.find((c) => c.id === Number(params.get("category_id")) && c.status === "active");
  return {
    id,
    name: params.get("description") || "",
    type: params.get("type"),
    amount: params.get("amount") || "",
    currency_id: Number(params.get("currency_id")) || 0,
    category_id: category?.id,
    accounts: (params.get("accounts") || "").split(",").map(Number),
  };
}

/** The page that records a card purchase, already filled in. The API gives a card exactly one currency, so the form knows it. */
export function cardPurchaseHref({ account_id, purchase_date, amount, installments }: { account_id: number; purchase_date: string; amount: string; installments: number }) {
  return `/transactions/new?${new URLSearchParams({
    type: "expense", account_id: String(account_id), amount, date: purchase_date, installments: String(installments), returnTo: "/budgets",
  })}`;
}
