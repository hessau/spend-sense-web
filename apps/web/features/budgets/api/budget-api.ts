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
  Outlook,
  Purchase,
  PurchasePreview,
  SavedItem,
  SavedMonth,
  SetUpBudgets,
  StartMonth,
  Template,
  TemplateFields,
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
  outlook: () => data<Outlook>("budget-outlook"),
  /** Saves nothing, so it needs no key. */
  previewPurchase: (purchase: Purchase) => data<PurchasePreview>("budget-purchase-preview", { method: "POST", json: purchase }),
  /** The earlier months that were started, newest first. */
  pastMonths: async () => (await data<{ month: string }[]>("budgets")).map(({ month }) => month),
  results: (month: string) => data<MonthResults>(`budgets/${month}/results`),
  changeRole: (month: string, accountId: number, role: AccountRole, expected_version: number) =>
    data<SavedMonth>(`budgets/${month}/accounts/${accountId}`, { method: "PATCH", json: { role, expected_version } }),
  addItem: (month: string, input: ItemFields, key: string) => create<SavedItem>(`budgets/${month}/items`, input, key),
  /** From now on, what it repeats changes too, only in what this really changes. */
  changeItem: (item: SavedItem, changes: Partial<ItemFields>, fromNowOn = false) =>
    data<SavedItem>(`budget-items/${item.id}`, { method: "PATCH", json: { ...changes, expected_version: item.version, ...(fromNowOn ? { from_now_on: true } : {}) } }),
  /** From now on, it also stops repeating. */
  removeItem: async (item: SavedItem, fromNowOn = false) => {
    await request(`budget-items/${item.id}?expected_version=${item.version}${fromNowOn ? "&from_now_on=true" : ""}`, { method: "DELETE" });
  },
  templates: () => data<Template[]>("budget-templates"),
  /** With a month, its items are also added there. Otherwise they come with the next month that starts. */
  addTemplate: (template: TemplateFields, key: string, month?: string) =>
    create<SavedItem>("budget-templates", { template, ...(month ? { add_to_month: month } : {}) }, key),
  /** For the months that start from now on. What is already planned stays. */
  changeTemplate: ({ id, version }: SavedItem, template: TemplateFields) =>
    data<SavedItem>(`budget-templates/${id}`, { method: "PATCH", json: { template, expected_version: version } }),
  stopTemplate: async ({ id, version }: SavedItem) => {
    await request(`budget-templates/${id}?expected_version=${version}`, { method: "DELETE" });
  },
  /** Moves unfinished items of an earlier month to the current one: all of them, or none. */
  carryOver: (month: string, items: SavedItem[]) =>
    data<SavedItem[]>(`budgets/${month}/carry-overs`, { method: "POST", json: { items: items.map(({ id, version }) => ({ id, expected_version: version })) } }),
  linkable: (itemId: number, offset: number) => request<LinkablePage>(`budget-items/${itemId}/linkable-transactions?limit=20&offset=${offset}`),
  addLink: (itemId: number, link: NewLink, key: string) => create<{ id: number }>(`budget-items/${itemId}/links`, link, key),
  /** Removing it twice also succeeds. */
  removeLink: async (linkId: number) => {
    await request(`budget-links/${linkId}`, { method: "DELETE" });
  },
  transactionLinks: (transactionId: number) => data<TransactionLinks>(`transactions/${transactionId}/budget-links`),
};
