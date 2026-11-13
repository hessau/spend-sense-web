import { Suspense } from "react";
import { TransferForm } from "../../../../components/finance/transfers";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <TransferForm />
    </Suspense>
  );
}
