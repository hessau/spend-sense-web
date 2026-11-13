import { Suspense } from "react";
import { TransactionForm } from "../../../../components/finance/transactions";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <TransactionForm />
    </Suspense>
  );
}
