import { Suspense } from "react";
import { AccountsScreen } from "../../../components/finance/accounts";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <AccountsScreen />
    </Suspense>
  );
}
