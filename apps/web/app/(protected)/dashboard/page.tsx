import { Suspense } from "react";
import { DashboardScreen } from "../../../components/finance/dashboard";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <DashboardScreen />
    </Suspense>
  );
}
