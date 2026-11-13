import { Suspense } from "react";
import { AccountDetail } from "../../../../../components/finance/accounts";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <AccountDetail id={id} edit />
    </Suspense>
  );
}
