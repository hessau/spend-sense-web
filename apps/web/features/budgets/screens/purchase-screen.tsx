"use client";
import { useState } from "react";
import { Button, Stack, Typography } from "@mui/material";
import { ErrorNotice, Field, Panel, useResource, Validation } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { validAmount } from "../../../lib/finance";
import { budgetApi } from "../api/budget-api";
import type { PurchasePreview } from "../api/models";
import { monthsFrom, useBudgetFormat } from "../logic/format";
import { lastCurrency } from "../logic/last-currency";
import { Amounts } from "./amounts";
import { HealthChip } from "./health";
import { OtherPage, SetUpFirst } from "./other-page";

export function PurchaseScreen() {
  const settings = useResource(budgetApi.settings, []);
  return (
    <OtherPage title="Plan a purchase" error={settings.error} reload={settings.reload}
      description="See what a purchase would do to each month before you decide. Nothing is saved.">
      {!settings.value ? null
        : settings.value.current_month ? <PlanPurchase currentMonth={settings.value.current_month} />
        : <SetUpFirst />}
    </OtherPage>
  );
}

function PlanPurchase({ currentMonth }: { currentMonth: string }) {
  const { currencies, userId } = useFinance();
  const format = useBudgetFormat();
  const [currency, setCurrency] = useState<number | "">(() =>
    currencies.length === 1 ? currencies[0]!.id : currencies.find(({ id }) => id === lastCurrency(userId))?.id ?? "");
  const [amount, setAmount] = useState("");
  const [firstMonth, setFirstMonth] = useState(currentMonth);
  const [payments, setPayments] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [preview, setPreview] = useState<PurchasePreview>();
  const decimals = currencies.find(({ id }) => id === currency)?.decimal_places ?? 2;
  const native = { select: { native: true }, inputLabel: { shrink: true } };

  /** An answer never stands next to values it is not about. */
  const change = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    set(event.target.value);
    setPreview(undefined);
    setError(undefined);
  };

  async function ask() {
    setPreview(undefined);
    if (!validAmount(amount.trim(), decimals))
      return setError(new Error(`Enter a price above zero with at most ${decimals} decimal places.`));
    setBusy(true);
    setError(undefined);
    try {
      setPreview(await budgetApi.previewPurchase({
        currency_id: Number(currency), amount: amount.trim(), first_month: firstMonth, payments: Number(payments) }));
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  }
  return (
    <>
      <Panel>
        <Validation error={error}>
          <Stack component="form" spacing={3} onSubmit={(event) => { event.preventDefault(); void ask(); }}>
            <Stack component="fieldset" disabled={busy} spacing={4} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
              <Field label="Price" name="amount" required inputMode="decimal" value={amount} onChange={change(setAmount)}
                helperText={`The whole price, with up to ${decimals} decimal places`} />
              <Field select label="Currency" name="currency_id" required value={currency} slotProps={native}
                onChange={change((value) => setCurrency(Number(value)))}>
                <option value="" disabled>Choose a currency</option>
                {currencies.map(({ id, code }) => <option key={id} value={id}>{code}</option>)}
              </Field>
              <Field select label="First payment" name="first_month" value={firstMonth} slotProps={native} onChange={change(setFirstMonth)}>
                {monthsFrom(currentMonth, 13).map((month) => <option key={month} value={month}>{format.month(month)}</option>)}
              </Field>
              <Field label="Monthly payments" name="payments" type="number" required value={payments} onChange={change(setPayments)}
                slotProps={{ htmlInput: { min: 1, max: 24, step: 1 } }} helperText="From 1 to 24, without interest. Use 1 to pay it all at once." />
            </Stack>
            <ErrorNotice error={error} />
            <div><Button type="submit" variant="contained" disabled={busy}>{busy ? "Checking…" : "Check"}</Button></div>
          </Stack>
        </Validation>
      </Panel>
      <div role="status">{preview ? <Answer preview={preview} /> : null}</div>
      {preview ? <Months preview={preview} /> : null}
    </>
  );
}

const answers = {
  covered: "Every month shown still covers its plan.",
  needs_reserve: "At least one month would need your reserve.",
  short: "At least one month would not have enough, even with your reserve.",
} as const;

function Answer({ preview: { health, health_without } }: { preview: PurchasePreview }) {
  return (
    <Panel>
      <Stack spacing={1}>
        <Typography sx={{ fontWeight: 700 }}>{answers[health]}</Typography>
        {health !== "covered" && health === health_without ? <Typography>This is already so without the purchase.</Typography> : null}
        <Typography variant="body2" color="text.secondary">
          New card purchases and one-time items of later months are not included. If you decide to buy it, add it to your budget as an expense.
        </Typography>
      </Stack>
    </Panel>
  );
}

function Months({ preview }: { preview: PurchasePreview }) {
  const format = useBudgetFormat();
  return (
    <Panel>
      <Stack component="section" spacing={3} aria-labelledby="purchase-months">
        <Typography component="h2" variant="h6" id="purchase-months">Money left each month</Typography>
        {preview.months.map((month) => (
          <Stack key={month.month} spacing={1}>
            <Typography component="h3" sx={{ fontWeight: 700 }}>{format.month(month.month)}</Typography>
            <div><HealthChip health={month.health} /></div>
            <Amounts rows={[
              ["Payment", format.amount(month.payment, preview)],
              ["Without the purchase", format.amount(month.money_left_without, preview)],
              ["With the purchase", format.amount(month.money_left_with, preview)],
            ]} />
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}
