import { Suspense } from "react";
import { CategoriesScreen } from "../../../components/finance/categories";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <CategoriesScreen />
    </Suspense>
  );
}
