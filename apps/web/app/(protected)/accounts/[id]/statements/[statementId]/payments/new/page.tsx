import { Suspense } from "react";
import { CardPaymentScreen } from "../../../../../../../../components/finance/credit-cards/payment";
export default async function Page({ params }: { params: Promise<{ id: string; statementId: string }> }) {
  const { id, statementId } = await params;
  return <Suspense fallback={<p role="status">Loading card information…</p>}><CardPaymentScreen accountId={id} statementId={statementId} /></Suspense>;
}
