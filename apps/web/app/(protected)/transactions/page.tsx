import { Suspense } from "react";
import { TransactionsScreen } from "../../../components/finance/transactions";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <TransactionsScreen />
    </Suspense>
  );
}
