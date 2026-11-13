"use client";

import { ErrorState, PageContainer } from "@spendsense/financial-components";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageContainer sx={{ py: { xs: 6, md: 10 } }}>
      <ErrorState
        title="SpendSense couldn’t load this page"
        description="Your existing financial data is safe. Try again, and if the problem continues, check your connection."
        retry={reset}
      />
    </PageContainer>
  );
}
