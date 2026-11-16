import { Suspense } from "react";
import { InstallmentScreen } from "../../../../../../components/finance/credit-cards/screens";
export default async function Page({ params }: { params: Promise<{ id: string; planId: string }> }) {
  const { id, planId } = await params;
  return <Suspense fallback={<p role="status">Loading card information…</p>}><InstallmentScreen accountId={id} planId={planId} /></Suspense>;
}
