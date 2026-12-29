import { useState } from "react";
import { Chip, Stack, Typography } from "@mui/material";
import { budgetApi } from "../api/budget-api";
import type { MonthBudget, StartMonth } from "../api/models";
import { useCreate } from "../logic/use-create";
import { CreateForm } from "./create-form";
import { Panel } from "../../../components/finance/shared";
import { useBudgetFormat } from "../logic/format";
import { amountStyle, Figures } from "./figures";
import { chosenRoles, RoleFields, rolesFrom } from "./role-field";

export function StartMonthView({ budget, stale, finish }: { budget: MonthBudget; stale: boolean; finish: (error?: unknown) => void }) {
  const request = useCreate<StartMonth>(`budget:start:${budget.month}`, budgetApi.startMonth, finish);
  const [roles, setRoles] = useState(() => rolesFrom(request.original?.account_roles));
  const format = useBudgetFormat();
  const withoutRole = budget.accounts.filter(({ role }) => role === null).map(({ account_id, name }) => ({ id: account_id, name }));
  return (
    <Stack spacing={3}>
      <Chip label="Forecast · not saved" sx={{ alignSelf: "flex-start" }} />
      <Figures figures={budget.figures} />
      {budget.repeating_items.length ? (
        <Panel>
          <Stack component="section" spacing={2} aria-labelledby="budget-repeating">
            <Typography component="h2" variant="h6" id="budget-repeating">Repeating items</Typography>
            <Typography color="text.secondary">Starting the month adds these. The forecast already counts them.</Typography>
            <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
              {budget.repeating_items.map((item, index) => (
                <Stack component="li" key={index} direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                  <span>
                    <Typography component="span" sx={{ display: "block", fontWeight: 700 }}>{item.name}</Typography>
                    <Typography component="span" variant="body2" color="text.secondary">
                      {item.type === "income" ? "Income" : "Expense"} · {format.day(item.expected_date)}
                    </Typography>
                  </span>
                  <Typography component="span" sx={{ ...amountStyle, fontWeight: 600 }}>{format.amount(item.amount, item)}</Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </Panel>
      ) : null}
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
