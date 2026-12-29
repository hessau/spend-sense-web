"use client";
import { TransactionDetail } from "../../../../components/finance/transactions";
import { TransactionLinks } from "../../../../features/budgets/screens/transaction-links";

/** The page combines the two, so that transactions do not depend on budgets. */
export function TransactionPage({ id }: { id: string }) {
  return <TransactionDetail id={id} extra={(transaction) => <TransactionLinks transaction={transaction} />} />;
}
