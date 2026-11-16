export type FinancialResource = "accounts" | "categories" | "transactions" | "dashboard" | "cards" | "statements" | "plans" | "allocations";
export const refreshEvent = "spendsense:financial-refresh";
export function refreshFinancialResources(resources: readonly FinancialResource[]) {
  window.dispatchEvent(new CustomEvent(refreshEvent, { detail: resources }));
}
export const cardMutationResources = {
  purchase: ["accounts", "transactions", "dashboard", "cards", "statements", "plans"],
  payment: ["accounts", "transactions", "dashboard", "cards", "statements", "allocations"],
  allocation: ["cards", "statements", "allocations", "dashboard"],
  close: ["cards", "statements", "plans", "dashboard"],
  settings: ["accounts", "cards"],
} as const satisfies Record<string, readonly FinancialResource[]>;
