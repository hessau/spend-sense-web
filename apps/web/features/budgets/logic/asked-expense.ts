/** The budget page with the form for an expense open and filled in. */
export const expenseHref = ({ amount, currency_id }: { amount: string; currency_id: number }) =>
  `/budgets?${new URLSearchParams({ add: "expense", amount, currency_id: String(currency_id) })}`;

/** Reads what expenseHref wrote. The month is only shown in the browser, after it has loaded. */
export function askedExpense() {
  const params = new URLSearchParams(window.location.search);
  return params.get("add") === "expense" ? { amount: params.get("amount") ?? "", currency_id: Number(params.get("currency_id")) } : undefined;
}

/** So that loading the page again does not open the form again. */
export function forgetAskedExpense() {
  if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
}
