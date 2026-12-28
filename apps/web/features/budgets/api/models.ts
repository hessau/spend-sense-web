// Months are "YYYY-MM", days are "YYYY-MM-DD" and money is a decimal string.

export type AccountRole = "available" | "reserve" | "excluded";
export type RoleChoice = { account_id: number; role: AccountRole };

/** The time zone and month are null until budgets are set up. */
export type BudgetSettings = {
  setup_required: boolean;
  timezone: string | null;
  current_month: string | null;
};
export type SetUpBudgets = { timezone: string; account_roles: RoleChoice[] };
export type StartMonth = { month: string; account_roles: RoleChoice[] };
export type SavedMonth = { month: string; version: number };

export type ItemType = "income" | "expense";
export type ItemFields = {
  type: ItemType;
  name: string;
  category_id: number;
  currency_id: number;
  amount: string;
  expected_date: string;
  /** An item that is not included stays listed but counts in no figure. */
  included: boolean;
};
export type SavedItem = { id: number; version: number };

type InCurrency = { currency_id: number; currency_code: string };

export type BudgetFigures = InCurrency & {
  available_now: string;
  /** Never part of projected_money_left. */
  reserve: string;
  income_expected: string;
  planned_expenses: string;
  card_payments_due: string;
  remaining_commitments: string;
  projected_money_left: string;
};
export type BudgetAccount = {
  account_id: number;
  name: string;
  /** Null means not chosen yet, so its money is not counted. */
  role: AccountRole | null;
  balances: (InCurrency & { balance: string })[];
};
export type BudgetCard = InCurrency & {
  account_id: number;
  name: string;
  payment_due: string;
  /** A finished bill still has to be closed, so newer purchases are missing from payment_due. */
  closing_pending: boolean;
};
export type BudgetItem = SavedItem & ItemFields & InCurrency;

export type MonthBudget = {
  month: string;
  timezone: string;
  figures: BudgetFigures[];
  accounts: BudgetAccount[];
  cards: BudgetCard[];
  items: BudgetItem[];
} & (
  | { saved: true; version: number }
  /** A forecast: the month has not started and nothing is stored. */
  | { saved: false; version: null }
);
