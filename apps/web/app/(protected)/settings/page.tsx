import { Suspense } from "react";
import { SettingsScreen } from "../../../components/finance/workspace";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <SettingsScreen />
    </Suspense>
  );
}
