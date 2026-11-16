import { PageContainer } from "@spendsense/financial-components";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  primaryNavigation,
  secondaryNavigation,
} from "../../components/product-navigation";
import { WebAppShell } from "../../components/app-shell";
import { Workspace } from "../../components/finance/workspace";
import { authConfigured, getAuth } from "../../lib/auth/server";
import type { ReactNode } from "react";
export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  if (!authConfigured() || !(await getAuth().getSession())) redirect("/login");
  return (
    <WebAppShell
      navigation={primaryNavigation}
      secondaryNavigation={secondaryNavigation}
      title="Your workspace"
    >
      <PageContainer
        sx={{ py: { xs: 3, md: 5 }, "& h1": { overflowWrap: "anywhere" } }}
      >
        <Workspace cardsEnabled={process.env.CREDIT_CARD_EXPERIENCE_ENABLED === "true"}>{children}</Workspace>
      </PageContainer>
    </WebAppShell>
  );
}
