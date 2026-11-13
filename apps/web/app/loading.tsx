import { LoadingState, PageContainer } from "@spendsense/financial-components";

export default function Loading() {
  return (
    <PageContainer sx={{ py: { xs: 6, md: 10 } }}>
      <LoadingState label="Loading SpendSense" />
    </PageContainer>
  );
}
