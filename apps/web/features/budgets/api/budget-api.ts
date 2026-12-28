import { data, request } from "../../../lib/api/browser";
import type { TimezoneOption } from "../../../lib/api/models";
import type {
  AccountRole,
  BudgetSettings,
  ItemFields,
  LinkablePage,
  MonthBudget,
  MonthResults,
  NewLink,
  OutlookMonth,
  Purchase,
  PurchasePreview,
  SavedItem,
  SavedMonth,
  SetUpBudgets,
  StartMonth,
  TransactionLinks,
} from "./models";

// Sending the same key again returns the first answer instead of saving twice.
const create = <T>(path: string, json: unknown, key: string) =>
  data<T>(path, { method: "POST", json, headers: { "Idempotency-Key": key } });

// Changes send the version they are based on. The API refuses them if it is no longer the latest.
export const budgetApi = {
  timezones: () => data<TimezoneOption[]>("timezones"),
  settings: () => data<BudgetSettings>("budget-settings"),
  setUp: (input: SetUpBudgets, key: string) => create<SavedMonth>("budget-settings", input, key),
  startMonth: (input: StartMonth, key: string) => create<SavedMonth>("budgets", input, key),
  month: (month: string) => data<MonthBudget>(`budgets/${month}`),
  /** The six months after the current one. */
  outlook: async () => (await data<{ months: OutlookMonth[] }>("budget-outlook")).months,
  /** Saves nothing, so it needs no key. */
  previewPurchase: (purchase: Purchase) => data<PurchasePreview>("budget-purchase-preview", { method: "POST", json: purchase }),
  /** The earlier months that were started, newest first. */
  pastMonths: async () => (await data<{ month: string }[]>("budgets")).map(({ month }) => month),
  results: (month: string) => data<MonthResults>(`budgets/${month}/results`),
  changeRole: (month: string, accountId: number, role: AccountRole, expected_version: number) =>
    data<SavedMonth>(`budgets/${month}/accounts/${accountId}`, { method: "PATCH", json: { role, expected_version } }),
  addItem: (month: string, input: ItemFields, key: string) => create<SavedItem>(`budgets/${month}/items`, input, key),
  changeItem: (item: SavedItem, changes: Partial<ItemFields>) =>
    data<SavedItem>(`budget-items/${item.id}`, { method: "PATCH", json: { ...changes, expected_version: item.version } }),
  removeItem: async (item: SavedItem) => {
    await request(`budget-items/${item.id}?expected_version=${item.version}`, { method: "DELETE" });
  },
  /** Moves an unfinished item of an earlier month to the current one. */
  carryOver: (item: SavedItem) =>
    data<SavedItem>(`budget-items/${item.id}/carry-over`, { method: "POST", json: { expected_version: item.version } }),
  linkable: (itemId: number, offset: number) => request<LinkablePage>(`budget-items/${itemId}/linkable-transactions?limit=20&offset=${offset}`),
  addLink: (itemId: number, link: NewLink, key: string) => create<{ id: number }>(`budget-items/${itemId}/links`, link, key),
  /** Removing it twice also succeeds. */
  removeLink: async (linkId: number) => {
    await request(`budget-links/${linkId}`, { method: "DELETE" });
  },
  transactionLinks: (transactionId: number) => data<TransactionLinks>(`transactions/${transactionId}/budget-links`),
};
