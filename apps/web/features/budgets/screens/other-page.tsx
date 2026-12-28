import type { ReactNode } from "react";
import NextLink from "next/link";
import { Button, Stack } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { Empty, ResourceState } from "../../../components/finance/shared";
import { ApiError } from "../../../lib/api/client";

export const SetUpFirst = () => <Empty>Set up your budget first. Go back to this month to do it.</Empty>;

/** A page reached from the budget page, which it needs to be set up first. */
export function OtherPage({ title, description, error, reload, children }: {
  title: string;
  description: string;
  error: unknown;
  reload: () => void;
  /** Nothing while it loads. */
  children?: ReactNode;
}) {
  const setUpFirst = error instanceof ApiError && error.code === "budget_setup_required";
  return (
    <Stack spacing={3}>
      <PageHeader title={title} description={description} actions={<Button component={NextLink} href="/budgets">Back to this month</Button>} />
      {setUpFirst ? <SetUpFirst />
        : error || !children ? <ResourceState error={error} reload={reload} /> : children}
    </Stack>
  );
}
