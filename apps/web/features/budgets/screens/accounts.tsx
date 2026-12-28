import { useRef, useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { Panel } from "../../../components/finance/shared";
import { budgetApi } from "../api/budget-api";
import type { AccountRole, BudgetAccount, MonthBudget } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import type { useChange } from "../logic/use-change";
import { amountStyle } from "./figures";
import { RoleField, RoleHelp } from "./role-field";

type Changes = { stale: boolean; change: ReturnType<typeof useChange> };

export function Accounts({ budget, ...changes }: { budget: MonthBudget & { saved: true } } & Changes) {
  return (
    <Panel>
      <Stack component="section" spacing={3} aria-labelledby="budget-accounts">
        <Typography component="h2" variant="h6" id="budget-accounts">Accounts</Typography>
        {budget.accounts.length ? <RoleHelp /> : null}
        {budget.accounts.length ? budget.accounts.map((account) =>
          <AccountRow key={account.account_id} account={account} month={budget.month} version={budget.version} {...changes} />)
          : <Typography color="text.secondary">No active accounts. Credit cards are listed under card payments.</Typography>}
      </Stack>
    </Panel>
  );
}

function AccountRow({ account, month, version, stale, change }: { account: BudgetAccount; month: string; version: number } & Changes) {
  const { amount } = useBudgetFormat();
  const [choice, setChoice] = useState<AccountRole>();
  const chosen = useRef<HTMLInputElement>(null);
  async function save(role: AccountRole) {
    // The button that has the focus goes away.
    chosen.current?.focus();
    await change.run(() => budgetApi.changeRole(month, account.account_id, role, version));
    setChoice(undefined);
  }
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 2 }}>
      <Stack spacing={0.5}>
        <Typography component="h3" sx={{ fontWeight: 700 }}>{account.name}</Typography>
        {account.balances.map((balance) =>
          <Typography key={balance.currency_id} sx={amountStyle}>{amount(balance.balance, balance)}</Typography>)}
        {account.role ? null : <Typography>Its money is not counted until you choose a role.</Typography>}
      </Stack>
      <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
        <RoleField account={account.name} value={choice ?? account.role} onChange={setChoice} chosenRef={chosen} />
        {choice && choice !== account.role ?
          <Button variant="contained" disabled={stale || change.busy} onClick={() => void save(choice)}>Save role of {account.name}</Button> : null}
      </Stack>
    </Box>
  );
}
