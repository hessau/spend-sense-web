import { Suspense } from "react";
import { StatementScreen } from "../../../../../../components/finance/credit-cards/screens";
export default async function Page({ params }: { params: Promise<{ id: string; statementId: string }> }) {
  const { id, statementId } = await params;
  return <Suspense fallback={<p role="status">Loading card information…</p>}><StatementScreen accountId={id} statementId={statementId} /></Suspense>;
}
