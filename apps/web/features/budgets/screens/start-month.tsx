import { useState } from "react";
import { Chip, Stack, Typography } from "@mui/material";
import { budgetApi } from "../api/budget-api";
import type { MonthBudget, StartMonth } from "../api/models";
import { useCreate } from "../logic/use-create";
import { CreateForm } from "./create-form";
import { Figures } from "./figures";
import { chosenRoles, RoleFields, rolesFrom } from "./role-field";

export function StartMonthView({ budget, stale, finish }: { budget: MonthBudget; stale: boolean; finish: (error?: unknown) => void }) {
  const request = useCreate<StartMonth>(`budget:start:${budget.month}`, budgetApi.startMonth, finish);
  const [roles, setRoles] = useState(() => rolesFrom(request.original?.account_roles));
  const withoutRole = budget.accounts.filter(({ role }) => role === null).map(({ account_id, name }) => ({ id: account_id, name }));
  return (
    <Stack spacing={3}>
      <Chip label="Forecast · not saved" sx={{ alignSelf: "flex-start" }} />
      <Figures figures={budget.figures} />
      <CreateForm request={request} action="Start this month" stale={stale}
        onSubmit={() => void request.submit({ month: budget.month, account_roles: chosenRoles(withoutRole, roles) })}>
        <Typography component="h2" variant="h6">Start this month</Typography>
        <Typography color="text.secondary">
          Your accounts keep last month’s roles.{withoutRole.length ? " These have none yet, so their money is not in the forecast:" : ""}
        </Typography>
        <RoleFields accounts={withoutRole} roles={roles} onChange={setRoles} />
      </CreateForm>
    </Stack>
  );
}
