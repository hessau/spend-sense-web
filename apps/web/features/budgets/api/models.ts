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

/** On which days something repeats. A shorter month uses its last day. */
export type Schedule = {
  /** Twice a month adds two items to each month. */
  every: "month" | "half_month" | "year";
  day: number;
  /** Only for twice a month. */
  second_day: number | null;
  /** Only for every year: 12 is December. */
  month: number | null;
};
/** What repeats. Each month that starts gets its items. */
export type TemplateFields = Pick<ItemFields, "type" | "name" | "category_id" | "currency_id" | "amount"> & Schedule;
export type Template = SavedItem & TemplateFields;

type InCurrency = { currency_id: number; currency_code: string };

export type BudgetFigures = InCurrency & {
  available_now: string;
  /** Never part of projected_money_left. */
  reserve: string;
  income_expected: string;
  /** The full plan, also what is already paid. */
  planned_expenses: string;
  /** What is left to pay of the planned expenses. */
  unpaid_expenses: string;
  card_payments_due: string;
  remaining_commitments: string;
  projected_money_left: string;
  health: Health;
};
/** Whether the money covers the plan: yes, only with the reserve, or not even then. */
export type Health = "covered" | "needs_reserve" | "short";
/** What makes the months ahead incomplete. */
export type Gaps = {
  /** A card has a bill to close, so its newer purchases are missing. */
  closing_pending: boolean;
  /** Some account has no role yet, so its money is not counted. */
  roles_missing: boolean;
};
export type Outlook = Gaps & { months: OutlookMonth[] };
export type OutlookMonth = {
  month: string;
  figures: (InCurrency & {
    income: string;
    expenses: string;
    card_payments: string;
    /** Starts from what the month before leaves. */
    money_left: string;
    health: Health;
  })[];
};
export type Purchase = { currency_id: number; amount: string; payments: number } & (
  /** Cash or a debit card. */
  | { first_month: string }
  /** A credit card. Its dates decide the months of the payments. */
  | { card: { account_id: number; purchase_date: string } }
);
/** The API's limits, for a form that offers only what it accepts. A test compares them with its contract. */
export const purchaseLimits = { payments: 24, monthsAhead: 12 } as const;
export type PurchasePreview = InCurrency & Gaps & {
  /** That of the worst month. */
  health: Health;
  health_without: Health;
  /** Null when it is not paid with a credit card. */
  card: {
    account_id: number;
    name: string;
    /** "0" when it fits. Null when the card has no limit saved. */
    over_limit_amount: string | null;
  } | null;
  months: { month: string; payment: string; money_left_without: string; money_left_with: string; health: Health }[];
};
export type MonthResults = {
  month: string;
  totals: (InCurrency & { planned_income: string; received_income: string; planned_expenses: string; paid_expenses: string })[];
  items: (InCurrency & Pick<ItemFields, "type" | "name" | "category_id" | "expected_date" | "included"> & {
    id: number;
    status: ItemStatus;
    /** For an item that was carried over to this month, what was still left then. */
    planned_amount: string;
    /** Payments count in the month of their own date. */
    linked_amount: string;
    carried_over: boolean;
  })[];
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
/** For income, "paid" means received. */
export type ItemStatus = "unpaid" | "partially_paid" | "paid";
export type ItemLink = {
  id: number;
  transaction_id: number;
  description: string;
  transaction_date: string;
  /** The part of the transaction that belongs to the item. */
  amount: string;
  /** Bought with a credit card, so the card's bill asks for this money. */
  on_card: boolean;
  /** Nothing more follows: the item is paid, also when this is less than planned. */
  final_payment: boolean;
};
export type BudgetItem = SavedItem & ItemFields & InCurrency & {
  status: ItemStatus;
  /** Can be more than the planned amount. */
  linked_amount: string;
  /** The part of linked_amount bought with a credit card. */
  on_card_amount: string;
  /** Never below zero. */
  unpaid_amount: string;
  links: ItemLink[];
  repeats: (Schedule & { template_id: number }) | null;
};

export type RepeatingItem = InCurrency & Pick<ItemFields, "type" | "name" | "amount" | "expected_date">;

export type NewLink = { transaction_id: number; amount: string; final_payment?: true };
export type LinkableTransaction = {
  id: number;
  account_name: string;
  description: string;
  transaction_date: string;
  amount: string;
  /** The most that can be linked. */
  unlinked_amount: string;
};
export type LinkablePage = { data: LinkableTransaction[]; pagination: { has_more: boolean } };
export type TransactionLinks = {
  unlinked_amount: string;
  links: {
    id: number;
    item_id: number;
    item_name: string;
    /** The item left its month's plan, but the link still uses the transaction. */
    item_removed: boolean;
    /** Can be an earlier month. */
    month: string;
    amount: string;
  }[];
  /** The items that more of it can be linked to, as the API decides. A late one is of an earlier month. */
  linkable_items: { id: number; name: string; month: string; expected_date: string }[];
};

export type MonthBudget = {
  month: string;
  timezone: string;
  figures: BudgetFigures[];
  accounts: BudgetAccount[];
  cards: BudgetCard[];
  items: BudgetItem[];
  /** What the last started month left to pay or receive. They count in no figure here. */
  unfinished_items: BudgetItem[];
  /** What starting the month will add, already in the figures. Empty once it has started. */
  repeating_items: RepeatingItem[];
} & (
  | { saved: true; version: number }
  /** A forecast: the month has not started and nothing is stored. */
  | { saved: false; version: null }
);
