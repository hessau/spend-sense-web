import { Suspense } from "react";
import { OnboardingScreen } from "../../../components/finance/accounts";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <OnboardingScreen />
    </Suspense>
  );
}
