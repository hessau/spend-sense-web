"use client";
import { Alert, Link, Stack, Typography } from "@mui/material";
import type { AccountResponse } from "../../../lib/api/models";
import { cardApi, isCard } from "../../../lib/credit-cards/api";
import { billingDate } from "../../../lib/credit-cards/dates";
import { useFinance } from "../workspace";
import { Panel, useResource } from "../shared";
import { CardAmount, ReadResult } from "./views";
import { readState } from "./views";

export function UpcomingCardPayments({ accountId, currencyId }: { accountId: string; currencyId: string }) {
  const { accounts, cardsEnabled } = useFinance();
  if (!cardsEnabled) return null;
  const cards = accounts.filter((a) => isCard(a) && (!accountId || a.id === Number(accountId)) && (!currencyId || a.currencies.some((c) => c.currency_id === Number(currencyId))));
  return <Stack component="section" spacing={2}>
    <Typography variant="h6" component="h2">Upcoming card payments</Typography>
    <Typography color="text.secondary">Current obligations across all billing periods. Activity date filters do not change these amounts.</Typography>
    {cards.length ? cards.map((card) => <Obligations key={card.id} account={card} />) : <Alert severity="info">No cards match the selected account and currency.</Alert>}
  </Stack>;
}
function Obligations({ account }: { account: AccountResponse }) {
  const summary = useResource(() => cardApi.summary(account.id), [account.id], ["cards", "dashboard"]);
  return <Panel>
    <Stack spacing={2}>
      <Link href={`/accounts/${account.id}`}>
        {account.name}
      </Link>
      <ReadResult state={readState(summary)}>
        {(value) => <>
          {[...(value.next_statement ? [value.next_statement] : []), ].map((s) => <Stack key={s.id} spacing={1}>
            <Link href={`/accounts/${account.id}/statements/${s.id}`}>Statement payment: <CardAmount amount={s.remaining_payment} currency={s} />
            </Link>
            <Typography>
              {s.is_overdue ? "Overdue · " : ""}Due {billingDate(s.due_date)} · {s.billing_timezone}
            </Typography>
          </Stack>)}
          {!value.next_statement ? <Typography>No unpaid closed statements.</Typography> : null}
          <Typography>{value.unpaid_statement_count} unpaid statements · <CardAmount amount={value.unpaid_statement_total} currency={value} /></Typography>
          <Typography>{value.overdue_statement_count} overdue statements · <CardAmount amount={value.overdue_statement_total} currency={value} /></Typography>
          <Link href={`/accounts/${account.id}/statements?status=closed`}>Browse closed statements</Link>
          {value.open_statement ? <Typography>Estimated upcoming payment: <CardAmount amount={value.open_statement.statement_total} currency={value.open_statement} /> · closes {billingDate(value.open_statement.closing_date)} · may change</Typography> : null}
        </>}
      </ReadResult>
    </Stack>
  </Panel>;
}
