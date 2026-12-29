"use client";
import { useState } from "react";
import { Chip, Stack, Typography } from "@mui/material";
import { Empty, Field, Panel, ResourceState, useResource } from "../../../components/finance/shared";
import { budgetApi } from "../api/budget-api";
import type { MonthResults } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { Amounts } from "./amounts";
import { ItemStatusChip } from "./item-payments";
import { OtherPage } from "./other-page";

export function PastScreen() {
  const months = useResource(budgetApi.pastMonths, []);
  return (
    <OtherPage title="Past months" error={months.error} reload={months.reload}
      description="What you planned, and what you paid or received for it. A payment counts in the month of its date. Spending that was not planned is not included.">
      {!months.value ? null
        : months.value.length ? <PastMonths months={months.value} />
        : <Empty>There are no past months yet. This month will be here when the next one starts.</Empty>}
    </OtherPage>
  );
}

/** Newest first. */
function PastMonths({ months }: { months: string[] }) {
  const format = useBudgetFormat();
  const [month, setMonth] = useState(months[0]!);
  const results = useResource(() => budgetApi.results(month), [month], ["transactions"]);
  return (
    <>
      <Field select label="Month" value={month} onChange={(event) => setMonth(event.target.value)}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
        {months.map((value) => <option key={value} value={value}>{format.month(value)}</option>)}
      </Field>
      {results.value ? <Results results={results.value} /> : <ResourceState error={results.error} reload={results.reload} />}
    </>
  );
}

function Results({ results: { totals, items } }: { results: MonthResults }) {
  const format = useBudgetFormat();
  if (!items.length) return <Empty>Nothing was planned in this month.</Empty>;
  return (
    <>
      {totals.map((total) => (
        <Panel key={total.currency_id}>
          <Stack component="section" spacing={2} aria-label={`Totals in ${total.currency_code}`}>
            <Typography component="h2" variant="h6">{total.currency_code}</Typography>
            <Amounts rows={[
              ["Income planned", format.amount(total.planned_income, total)],
              ["Income received", format.amount(total.received_income, total)],
              ["Expenses planned", format.amount(total.planned_expenses, total)],
              ["Expenses paid", format.amount(total.paid_expenses, total)],
            ]} />
          </Stack>
        </Panel>
      ))}
      <Panel>
        <Stack component="section" spacing={3} aria-labelledby="past-items">
          <Typography component="h2" variant="h6" id="past-items">Planned items</Typography>
          {items.map((item) => (
            <Stack key={item.id} spacing={1}>
              <Typography component="h3" sx={{ fontWeight: 700 }}>{item.name}</Typography>
              <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="body2" color="text.secondary">
                  {item.type === "income" ? "Income" : "Expense"} · {format.day(item.expected_date)}
                </Typography>
                <ItemStatusChip item={item} />
                {item.carried_over ? <Chip size="small" variant="outlined" label="Rest carried over" /> : null}
                {item.included ? null : <Chip size="small" label="Excluded" />}
              </Stack>
              <Amounts rows={[
                ["Planned", format.amount(item.planned_amount, item)],
                [item.type === "income" ? "Received" : "Paid", format.amount(item.linked_amount, item)],
              ]} />
            </Stack>
          ))}
        </Stack>
      </Panel>
    </>
  );
}
