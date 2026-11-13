import { NotFoundState, PageContainer } from "@spendsense/financial-components";

export default function NotFound() {
  return (
    <PageContainer sx={{ py: { xs: 6, md: 10 } }}>
      <NotFoundState />
    </PageContainer>
  );
}
