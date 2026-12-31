import { useState } from "react";
import Link from "next/link";
import { Button, Stack, Typography } from "@mui/material";
import { Field, Panel, ResourceState, useResource } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { refreshFinancialResources } from "../../../lib/financial-refresh";
import { matchBrowserTimezone } from "../../../lib/timezones";
import { budgetApi } from "../api/budget-api";
import type { SetUpBudgets } from "../api/models";
import { useCreate } from "../logic/use-create";
import { CreateForm } from "./create-form";
import { chosenRoles, RoleFields, rolesFrom } from "./role-field";

export function SetupView({ stale, finish }: { stale: boolean; finish: (error?: unknown) => void }) {
  const accounts = useFinance().accounts.filter((account) => account.status === "active" && account.category !== "credit");
  const zones = useResource(budgetApi.timezones, []);
  // Every screen reads the saved time zone with the accounts, so they are read again once it exists.
  const request = useCreate<SetUpBudgets>("budget:setup", budgetApi.setUp, (error?: unknown) => {
    if (!error) refreshFinancialResources(["accounts"]);
    finish(error);
  });
  const [zone, setZone] = useState(request.original?.timezone);
  const [roles, setRoles] = useState(() => rolesFrom(request.original?.account_roles));
  if (!accounts.length && !request.original)
    return (
      <Panel>
        <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
          <Typography>A budget starts from the money in your accounts. Add an account that is not a credit card to begin.</Typography>
          <Button component={Link} href="/accounts/new" variant="contained">Add account</Button>
        </Stack>
      </Panel>
    );
  if (!zones.value) return <ResourceState error={zones.error} reload={zones.reload} />;
  const timezone = zone ?? matchBrowserTimezone(zones.value);
  return (
    <CreateForm request={request} action="Start budgeting" stale={stale}
      onSubmit={() => void request.submit({ timezone, account_roles: chosenRoles(accounts, roles) })}>
      <Field select fullWidth required name="timezone" label="Time zone" value={timezone} onChange={(event) => setZone(event.target.value)}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        helperText="Decides when each day and month starts and ends, here and in your reports. It cannot be changed after setup.">
        <option value="" disabled>Choose a time zone</option>
        {zones.value.map(({ id, name }) => <option key={id} value={id}>{name} — {id}</option>)}
      </Field>
      <Typography component="h2" variant="h6">What is each account for?</Typography>
      <Typography color="text.secondary">Credit cards are not listed. Their payments are counted when they are due.</Typography>
      <RoleFields accounts={accounts} roles={roles} onChange={setRoles} />
    </CreateForm>
  );
}
