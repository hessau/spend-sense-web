"use client";
import { useState } from "react";
import NextLink from "next/link";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { DatePicker } from "@spendsense/financial-components";
import { ErrorNotice, Field, Panel, useResource, Validation } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { isCard } from "../../../lib/credit-cards/api";
import { validAmount } from "../../../lib/finance";
import { wallTime } from "../../../lib/reporting-zone";
import { cardPurchaseHref } from "../../../lib/planned-item";
import { budgetApi } from "../api/budget-api";
import { purchaseLimits, type Purchase, type PurchasePreview } from "../api/models";
import { expenseHref } from "../logic/asked-expense";
import { monthsFrom, useBudgetFormat } from "../logic/format";
import { lastCurrency } from "../logic/last-currency";
import { Amounts } from "./amounts";
import { GapsNotice } from "./gaps";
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
  const { accounts, currencies, userId, timezone } = useFinance();
  const format = useBudgetFormat();
  const [currency, setCurrency] = useState<number | "">(() =>
    currencies.length === 1 ? currencies[0]!.id : currencies.find(({ id }) => id === lastCurrency(userId))?.id ?? "");
  const [amount, setAmount] = useState("");
  const cards = accounts.filter((account) => isCard(account) && account.status === "active"
    && account.currencies.some((held) => held.currency_id === currency && held.status === "active"));
  const [cardId, setCardId] = useState(0);
  // A card without the chosen currency is no longer offered.
  const card = cards.find(({ id }) => id === cardId);
  // The API decides which day it is. This is only where the form starts.
  const [today] = useState(() => wallTime(timezone).slice(0, 10));
  const [date, setDate] = useState(today);
  const [firstMonth, setFirstMonth] = useState(currentMonth);
  const [payments, setPayments] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [answer, setAnswer] = useState<{ purchase: Purchase; preview: PurchasePreview }>();
  const decimals = currencies.find(({ id }) => id === currency)?.decimal_places ?? 2;
  const native = { select: { native: true }, inputLabel: { shrink: true } };

  /** An answer never stands next to values it is not about. */
  function changed() {
    setAnswer(undefined);
    setError(undefined);
  }
  const change = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    set(event.target.value);
    changed();
  };

  async function ask() {
    if (busy) return;
    setAnswer(undefined);
    if (!validAmount(amount.trim(), decimals))
      return setError(new Error(`Enter a price above zero with at most ${decimals} decimal places.`));
    if (card && !date) return setError(new Error("Choose the purchase date."));
    const purchase = { currency_id: Number(currency), amount: amount.trim(), payments: Number(payments),
      ...(card ? { card: { account_id: card.id, purchase_date: date } } : { first_month: firstMonth }) };
    setBusy(true);
    setError(undefined);
    try {
      setAnswer({ purchase, preview: await budgetApi.previewPurchase(purchase) });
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
              <Field select label="How will you pay?" name="card" value={card?.id ?? 0} slotProps={native} onChange={change((value) => setCardId(Number(value)))}
                helperText={card ? "Its dates decide when you pay each part" : undefined}>
                <option value={0}>Cash or debit card</option>
                {cards.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </Field>
              {card ? <DatePicker label="Purchase date" required value={date} onChange={(value) => { setDate(value); changed(); }} disabled={busy}
                min={today} max={`${Number(today.slice(0, 4)) + purchaseLimits.monthsAhead / 12}${today.slice(4)}`} />
              : <Field select label="First payment" name="first_month" value={firstMonth} slotProps={native} onChange={change(setFirstMonth)}>
                {monthsFrom(currentMonth, purchaseLimits.monthsAhead + 1).map((month) => <option key={month} value={month}>{format.month(month)}</option>)}
              </Field>}
              <Field label="Monthly payments" name="payments" type="number" required value={payments} onChange={change(setPayments)}
                slotProps={{ htmlInput: { min: 1, max: purchaseLimits.payments, step: 1 } }}
                helperText={`From 1 to ${purchaseLimits.payments}, without interest. Use 1 to pay it all at once.`} />
            </Stack>
            <ErrorNotice error={error} />
            {/* Unlike `disabled`, this keeps the focus on the button. */}
            <div><Button type="submit" variant="contained" aria-disabled={busy} sx={{ "&[aria-disabled=true]": { opacity: 0.4, cursor: "default" } }}>{busy ? "Checking…" : "Check"}</Button></div>
          </Stack>
        </Validation>
      </Panel>
      <div role="status">{answer ? <Answer {...answer} currentMonth={currentMonth} /> : null}</div>
      {answer ? <Months preview={answer.preview} /> : null}
    </>
  );
}

const answers = {
  covered: "Every month shown still covers its plan.",
  needs_reserve: "At least one month would need your reserve.",
  short: "At least one month would not have enough, even with your reserve.",
} as const;
const already = {
  covered: undefined,
  needs_reserve: "Without the purchase, at least one month would need your reserve already. Compare the months below.",
  short: "Without the purchase, at least one month would not have enough already. Compare the months below.",
} as const;

function Answer({ purchase, preview, currentMonth }: { purchase: Purchase; preview: PurchasePreview; currentMonth: string }) {
  const { cardsEnabled, timezone } = useFinance();
  const format = useBudgetFormat();
  const { health, health_without, card } = preview;
  // The card form records what was bought and refuses a later date, so a later purchase starts it at today.
  const today = wallTime(timezone).slice(0, 10);
  const buyLater = "card" in purchase && purchase.card.purchase_date > today;
  // Only this month's plan can change, so one form can take the whole purchase only when it is paid now.
  const now = "first_month" in purchase && purchase.payments === 1 && purchase.first_month === currentMonth;
  return (
    <Panel>
      <Stack spacing={1}>
        <Typography sx={{ fontWeight: 700 }}>{answers[health]}</Typography>
        {already[health_without] ? <Typography>{already[health_without]}</Typography> : null}
        {card?.over_limit_amount && Number(card.over_limit_amount) > 0 ? (
          <Alert severity="warning">With what you owe on {card.name} today, this would pass its credit limit by {format.amount(card.over_limit_amount, preview)}.</Alert>
        ) : null}
        <GapsNotice gaps={preview} />
        <Typography variant="body2" color="text.secondary">
          It leaves out new card purchases, one-time items of later months, and what you have not carried over from last month.
        </Typography>
        <Typography>
          If you decide to buy it, {"card" in purchase ? "record the purchase on the card when you buy it. Its payments then appear in your next months."
            : now ? "add it to your budget as an expense." : "add each payment to your budget as an expense once its month has started."}
        </Typography>
        {"card" in purchase && cardsEnabled && buyLater ? <Typography>Record it when you buy it. You can choose the date in the form.</Typography> : null}
        {"card" in purchase ? cardsEnabled ? (
          <div><Button variant="outlined" component={NextLink} href={cardPurchaseHref({ ...purchase.card, ...(buyLater ? { purchase_date: today } : {}), amount: purchase.amount, installments: purchase.payments })}>Record the purchase</Button></div>
        ) : null : now ? (
          <div><Button variant="outlined" component={NextLink} href={expenseHref(purchase)}>Add it to this month</Button></div>
        ) : null}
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
              [preview.card ? `Payment with ${preview.card.name}` : "Payment", format.amount(month.payment, preview)],
              ["Without the purchase", format.amount(month.money_left_without, preview)],
              ["With the purchase", format.amount(month.money_left_with, preview)],
            ]} />
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}
