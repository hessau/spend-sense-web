import { Suspense } from "react";
import { AccountForm } from "../../../../components/finance/accounts";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <AccountForm />
    </Suspense>
  );
}
