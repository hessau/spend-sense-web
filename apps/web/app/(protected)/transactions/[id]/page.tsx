import { Suspense } from "react";
import { TransactionPage } from "./transaction-page";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <TransactionPage id={id} />
    </Suspense>
  );
}
