import { data, request } from "../../../lib/api/browser";
import type { TimezoneOption } from "../../../lib/api/models";
import type {
  AccountRole,
  BudgetSettings,
  ItemFields,
  MonthBudget,
  SavedItem,
  SavedMonth,
  SetUpBudgets,
  StartMonth,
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
  changeRole: (month: string, accountId: number, role: AccountRole, expected_version: number) =>
    data<SavedMonth>(`budgets/${month}/accounts/${accountId}`, { method: "PATCH", json: { role, expected_version } }),
  addItem: (month: string, input: ItemFields, key: string) => create<SavedItem>(`budgets/${month}/items`, input, key),
  changeItem: (item: SavedItem, changes: Partial<ItemFields>) =>
    data<SavedItem>(`budget-items/${item.id}`, { method: "PATCH", json: { ...changes, expected_version: item.version } }),
  removeItem: async (item: SavedItem) => {
    await request(`budget-items/${item.id}?expected_version=${item.version}`, { method: "DELETE" });
  },
};
