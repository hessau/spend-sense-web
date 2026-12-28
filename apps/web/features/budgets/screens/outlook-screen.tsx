"use client";
import { Stack, Typography } from "@mui/material";
import { Empty, Panel, useResource } from "../../../components/finance/shared";
import { budgetApi } from "../api/budget-api";
import type { OutlookMonth } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { Amounts } from "./amounts";
import { amountStyle } from "./figures";
import { GapsNotice } from "./gaps";
import { HealthChip } from "./health";
import { OtherPage } from "./other-page";

/** The months ahead in each currency. The API calculates them, and nothing is saved. */
export function OutlookScreen() {
  const outlook = useResource(budgetApi.outlook, [], ["accounts", "transactions"]);
  return (
    <OtherPage title="Next months" error={outlook.error} reload={outlook.reload}
      description="What each month should leave, from your repeating items and the card payments already known. It leaves out new card purchases, one-time items of later months, and what you have not carried over from last month.">
      {outlook.value ? <><GapsNotice gaps={outlook.value} /><Months months={outlook.value.months} /></> : null}
    </OtherPage>
  );
}

function Months({ months }: { months: OutlookMonth[] }) {
  const format = useBudgetFormat();
  const currencies = new Map(months.flatMap(({ figures }) => figures.map((f) => [f.currency_id, f.currency_code])));
  if (!currencies.size) return <Empty>There is no money to show yet. Give an account a role or plan an item that repeats.</Empty>;
  return [...currencies].map(([id, code]) => (
    <Panel key={id}>
      <Stack component="section" spacing={3} aria-label={`Next months in ${code}`}>
        <Typography component="h2" variant="h6">{code}</Typography>
        {months.map(({ month, figures }) => {
          const f = figures.find(({ currency_id }) => currency_id === id);
          return f ? (
            <Stack key={month} spacing={1}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                <Typography component="h3" sx={{ fontWeight: 700 }}>{format.month(month)}</Typography>
                <Typography sx={{ ...amountStyle, fontWeight: 700 }}>{format.amount(f.money_left, f)}</Typography>
              </Stack>
              <div><HealthChip health={f.health} /></div>
              <Amounts rows={[
                ["Income", format.amount(f.income, f)],
                ["Expenses", format.amount(f.expenses, f)],
                ["Card payments", format.amount(f.card_payments, f)],
              ]} />
            </Stack>
          ) : null;
        })}
      </Stack>
    </Panel>
  ));
}
