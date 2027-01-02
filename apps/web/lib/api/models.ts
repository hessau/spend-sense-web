// Derived from the local Scalar API schema. Money stays in decimal strings.
export type AccountBalance = {
  account_id: number;
  /** False for a closed or deactivated account: listed, but not in the per-currency totals. */
  active: boolean;
  balance: string;
  currency_code: string;
  currency_id: number;
};

export type AccountResponse = {
  account_type_id: number;
  account_type_name: string;
  alias: string | null;
  category: string;
  currencies: Array<CurrencyResponse>;
  id: number;
  name: string;
  status: string;
};

export type AddCurrency = {
  currency_id: number;
  opening_balance?: string;
  opening_balance_at?: string | null;
};

export type CompleteProfile = {
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
};

export type CreateAccount = {
  account_type_id: number;
  alias?: string | null;
  currencies: Array<CurrencyInput>;
  name: string;
};

export type CreateTransaction = {
  account_id: number;
  adjustment_direction?: "increase" | "decrease" | null;
  amount: string;
  category_id?: number | null;
  currency_id: number;
  description: string;
  notes?: string | null;
  transaction_date: string;
  type: "income" | "expense" | "adjustment";
};

export type CreateTransfer = {
  description?: string | null;
  destination_account_id: number;
  destination_amount: string;
  destination_currency_id: number;
  exchange_rate: string;
  notes?: string | null;
  source_account_id: number;
  source_amount: string;
  source_currency_id: number;
  transfer_date: string;
};

export type CurrencyBalance = {
  balance: string;
  currency_code: string;
  currency_id: number;
};

export type CurrencyInput = {
  currency_id: number;
  is_primary?: boolean;
  opening_balance?: string;
  opening_balance_at?: string | null;
};

export type CurrencyResponse = {
  balance: string;
  code: string;
  currency_id: number;
  decimal_places: number;
  is_primary: boolean;
  name: string;
  status: string;
};

export type DataEnvelope_AccountResponse = {
  data: {
    account_type_id: number;
    account_type_name: string;
    alias: string | null;
    category: string;
    currencies: Array<CurrencyResponse>;
    id: number;
    name: string;
    status: string;
  };
};

export type DataEnvelope_HealthStatus = {
  data: {
    status: string;
  };
};

export type DataEnvelope_ProfileResponse = {
  data: {
    missing_fields: Array<string>;
    state: string;
    user: UserResponse;
  };
};

export type DataEnvelope_SummaryResponse = {
  data: {
    account_balances: Array<AccountBalance>;
    balances_by_currency: Array<CurrencyBalance>;
    period_totals: Array<Totals>;
    recent_transactions: Array<TransactionResponse>;
    spending_by_category: Array<Spending>;
    timezone: string;
  };
};

export type DataEnvelope_TransactionResponse = {
  data: {
    account_id: number;
    adjustment_direction: string | null;
    amount: string;
    category_id: number | null;
    created_at: string;
    currency_id: number;
    description: string;
    id: number;
    is_opening_balance: boolean;
    notes: string | null;
    transaction_date: string;
    transfer_id: number | null;
    type: "income" | "expense" | "adjustment" | "transfer_in" | "transfer_out";
    updated_at: string;
  };
};

export type DataEnvelope_TransferResponse = {
  data: {
    created_at: string;
    description?: string | null;
    destination_account_id: number;
    destination_amount: string;
    destination_currency_id: number;
    destination_transaction_id: number;
    exchange_rate: string;
    id: number;
    notes?: string | null;
    source_account_id: number;
    source_amount: string;
    source_currency_id: number;
    source_transaction_id: number;
    transfer_date: string;
    updated_at: string;
  };
};

export type DataEnvelope_UserResponse = {
  data: {
    email: string;
    first_name: string | null;
    id: number;
    last_name: string | null;
    username: string | null;
  };
};

export type DataEnvelope_Vec_AccountResponse = {
  data: Array<{
    account_type_id: number;
    account_type_name: string;
    alias: string | null;
    category: string;
    currencies: Array<CurrencyResponse>;
    id: number;
    name: string;
    status: string;
  }>;
};

export type ErrorBody = {
  code: string;
  fields?: Array<FieldError>;
  message: string;
  request_id: string;
};

export type ErrorEnvelope = {
  error: ErrorBody;
};

export type FieldError = {
  field: string;
  message: string;
};

export type HealthStatus = {
  status: string;
};

export type Pagination = {
  has_more: boolean;
  limit: number;
  offset: number;
};

export type PatchTransaction = {
  account_id?: number;
  adjustment_direction?: "increase" | "decrease" | null;
  amount?: string;
  category_id?: number | null;
  currency_id?: number;
  description?: string;
  notes?: string | null;
  transaction_date?: string;
  type?: "income" | "expense" | "adjustment";
};

export type PatchTransfer = {
  description?: string | null;
  destination_account_id?: number;
  destination_amount?: string;
  destination_currency_id?: number;
  exchange_rate?: string;
  notes?: string | null;
  source_account_id?: number;
  source_amount?: string;
  source_currency_id?: number;
  transfer_date?: string;
};

export type ProfileResponse = {
  missing_fields: Array<string>;
  state: string;
  user: UserResponse;
};

export type ReactivateCurrency = {
  status: string;
};

export type Spending = {
  amount: string;
  category_id: number;
  category_name: string;
  currency_id: number;
};

export type SummaryResponse = {
  account_balances: Array<AccountBalance>;
  balances_by_currency: Array<CurrencyBalance>;
  period_totals: Array<Totals>;
  recent_transactions: Array<TransactionResponse>;
  spending_by_category: Array<Spending>;
  timezone: string;
};

export type Totals = {
  currency_code: string;
  currency_id: number;
  expenses: string;
  income: string;
};

export type TransactionListEnvelope = {
  data: Array<TransactionResponse>;
  pagination: Pagination;
};

export type TransactionResponse = {
  account_id: number;
  adjustment_direction: string | null;
  amount: string;
  category_id: number | null;
  created_at: string;
  currency_id: number;
  description: string;
  id: number;
  is_opening_balance: boolean;
  notes: string | null;
  transaction_date: string;
  transfer_id: number | null;
  type: "income" | "expense" | "adjustment" | "transfer_in" | "transfer_out";
  updated_at: string;
};

export type TransferResponse = {
  created_at: string;
  description?: string | null;
  destination_account_id: number;
  destination_amount: string;
  destination_currency_id: number;
  destination_transaction_id: number;
  exchange_rate: string;
  id: number;
  notes?: string | null;
  source_account_id: number;
  source_amount: string;
  source_currency_id: number;
  source_transaction_id: number;
  transfer_date: string;
  updated_at: string;
};

export type UpdateAccount = {
  account_type_id?: number | null;
  alias?: string | null;
  name?: string | null;
};

export type UserResponse = {
  email: string;
  first_name: string | null;
  id: number;
  last_name: string | null;
  username: string | null;
};

export type Currency = {
  id: number;
  code: string;
  name: string;
  decimal_places: number;
};
export type AccountType = { id: number; name: string; category: string };
export type Category = {
  id: number;
  name: string;
  type: "income" | "expense";
  status: string;
  is_system: boolean;
  transaction_count: number;
};

export type TimezoneOption = {
  id: string;
  name: string;
  country_code: "MX" | "US";
};
