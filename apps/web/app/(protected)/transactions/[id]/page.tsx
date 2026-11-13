import { Suspense } from "react";
import { TransactionDetail } from "../../../../components/finance/transactions";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <TransactionDetail id={id} />
    </Suspense>
  );
}
