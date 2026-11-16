import { Suspense } from "react";
import { InstallmentsScreen } from "../../../../../components/finance/credit-cards/screens";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<p role="status">Loading card information…</p>}><InstallmentsScreen accountId={id} /></Suspense>;
}
