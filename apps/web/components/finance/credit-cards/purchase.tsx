"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import type { AccountResponse } from "../../../lib/api/models";
import type { CardTransaction } from "../../../lib/credit-cards/models";
import { cardApi } from "../../../lib/credit-cards/api";
import { isLower, safeReturn, validAmount } from "../../../lib/finance";
import { instantAt, wallTime } from "../../../lib/reporting-zone";
import { plannedItem } from "../../../lib/planned-item";
import { cardMutationResources, refreshFinancialResources } from "../../../lib/financial-refresh";
import { useFinance } from "../workspace";
import { useResource } from "../shared";
import { FinalPayment } from "../final-payment";
import { PlannedNotice } from "../planned-notice";
import { useCardOperation } from "./operation";
import { readState } from "./views";
import { CardAmount, ReadResult } from "./views";
import { billingDate } from "../../../lib/credit-cards/dates";

export function CardPurchaseForm({ account, transaction, onAccount, onType }: { account: AccountResponse; transaction?: CardTransaction; onAccount: (id: number) => void; onType: (type: string) => void }) {
  const { accounts, categories, timezone } = useFinance();
  const params = useSearchParams();
  const router = useRouter();
  const currency = account.currencies.find((c) => c.status === "active") || account.currencies[0];
  const planned = transaction ? undefined : plannedItem(params, categories);
  const [amount, setAmount] = useState(transaction?.amount || params.get("amount") || "");
  // Asked for from a planned purchase. Today keeps the current time.
  const [date, setDate] = useState(() => {
    const now = wallTime(timezone, transaction?.transaction_date);
    const asked = transaction ? null : params.get("date");
    return asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked !== now.slice(0, 10) ? `${asked}T12:00` : now;
  });
  const [description, setDescription] = useState(transaction?.description || planned?.name || "");
  const [notes, setNotes] = useState(transaction?.notes || "");
  const [category, setCategory] = useState(transaction?.category_id || planned?.category_id || "");
  const installments = transaction ? 0 : Number(params.get("installments"));
  const [financed, setFinanced] = useState(installments > 1);
  const [count, setCount] = useState(installments > 1 ? String(installments) : "");
  const [final, setFinal] = useState(false);
  // Lower than what was left to pay when the form opened.
  const lower = !!planned && isLower(amount, planned.amount);
  const [firstDate, setFirstDate] = useState("");
  const [confirmation, setConfirmation] = useState<string>();
  const [result, setResult] = useState<CardTransaction>();
  const settings = useResource(() => cardApi.settings(account.id), [account.id], ["cards"]);
  const summary = useResource(() => cardApi.summary(account.id), [account.id], ["cards"]);
  const valid = !!currency && validAmount(amount, currency.decimal_places) && !!date && !!category && !!description.trim() && (!financed || (/^\d+$/.test(count) && Number(count) >= 2 && Number(count) <= 120));
  const previewInput = financed ? {
    currency_id: currency?.currency_id || 0,
    amount,
    transaction_date: date ? instantAt(timezone, date) : "",
    installment_count: Number(count),
    ...(firstDate ? { first_billing_date: firstDate } : {}),
    expected_settings_version: settings.value?.version || 0,
  } : {
    currency_id: currency?.currency_id || 0,
    amount,
    ...(transaction ? { transaction_id: transaction.id } : {}),
  };
  // All financial inputs and the authoritative balance/settings revision take
  // part in request identity; useResource ignores superseded responses.
  const preview = useResource(async () => valid && settings.value ? cardApi.purchasePreview(account.id, previewInput, financed) : null,
    [account.id, JSON.stringify(previewInput), valid, summary.value?.calculated_at], ["cards"]);
  const payload = {
    account_id: account.id,
    currency_id: currency?.currency_id,
    type: "expense",
    category_id: Number(category),
    amount,
    transaction_date: date ? instantAt(timezone, date) : "",
    description: description.trim(),
    notes: notes.trim() || null,
    ...(planned ? { budget_item_id: planned.id } : {}),
    ...(lower && final ? { final_payment: true } : {}),
    ...(financed ? {
      installment_plan: {
        installment_count: Number(count),
        ...(firstDate ? { first_billing_date: firstDate } : {}),
        expected_settings_version: preview.value?.settings_version
      }
    } : {}),
  };
  const identity = JSON.stringify({ payload, preview: preview.value });
  const operation = useCardOperation<Record<string, unknown>, CardTransaction>({
    scope: `card-purchase:${transaction?.id || "new"}`,
    path: transaction ? `transactions/${transaction.id}` : "transactions",
    method: transaction ? "PATCH" : "POST",
    refusalSettles: !transaction,
    onSuccess: (saved) => {
      setResult({ ...saved, installment_plan_id: saved.installment_plan?.id ?? null,
        credit_impact: saved.credit_impact && currency ? { ...saved.credit_impact, currency_code: currency.code, decimal_places: currency.decimal_places } : null });
      refreshFinancialResources(cardMutationResources.purchase);
    }
  });
  const permitted = transaction ? transaction.capabilities?.edit.allowed === true && !transaction.installment_plan_id : summary.value?.capabilities.add_purchase.allowed === true;
  const needsWarning = preview.value?.warnings.some((warning) => warning.code === "credit_limit_exceeded");
  function submit() {
    if (!valid || !preview.value || !permitted || operation.locked) return;
    if (needsWarning && confirmation !== identity) {
      setConfirmation(identity);
      return;
    }
    void operation.submit(payload);
  }
  if (result) return <Stack spacing={3}>
    <Alert severity="success">Purchase saved. The full amount was recorded once as spending.</Alert>
    {result.credit_impact ? <Typography>Available credit after this purchase: <CardAmount
      amount={result.credit_impact.projected_available_credit}
      currency={result.credit_impact}
    />
    </Typography> : null}
    {result.warnings?.map((warning) => <Alert key={warning.code} severity="warning">
      {warning.code === "credit_limit_exceeded" ? result.credit_impact?.projected_over_limit_amount != null ? <>The committed purchase leaves the card over its configured limit by <CardAmount
        amount={result.credit_impact.projected_over_limit_amount}
        currency={result.credit_impact}
      />.</> : "The committed purchase exceeds the configured limit. Refresh the card details for the current credit information." : warning.code.replaceAll("_", " ")}
    </Alert>)}
    <Button variant="contained" onClick={() => router.push(safeReturn(params.get("returnTo")))}>Continue</Button>
  </Stack>;
  return <Stack
    component="form"
    spacing={3}
    sx={{ maxWidth: 800 }}
    onSubmit={(event) => {
      event.preventDefault();
      submit();
    }}
  >
    <PageHeader
      title={transaction ? "Edit card purchase" : "Add card purchase"}
      description="The full purchase amount counts as spending on the purchase date"
    />
    {/* A kept original is sent as it was, so it decides which item it belongs to. */}
    {operation.pending ? (operation.pending.payload.budget_item_id ? <PlannedNotice /> : null)
      : planned ? <PlannedNotice name={planned.name} /> : null}
    <Stack
      component="fieldset"
      spacing={3}
      disabled={!operation.ready || operation.locked}
      sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
    >
      <TextField
        select
        label="Account"
        value={account.id}
        disabled={!!transaction}
        onChange={(e) => onAccount(Number(e.target.value))}
        slotProps={{ select: { native: true } }}
      >
        {accounts.filter((a) => a.status === "active").map((a) => <option key={a.id} value={a.id}>
          {a.name}
        </option>)}
      </TextField>
      <TextField
        select
        label="Transaction type"
        value="expense"
        disabled={!!transaction || !!planned}
        onChange={(e) => onType(e.target.value)}
        slotProps={{ select: { native: true } }}
      >
        <option value="expense">expense</option>
        <option value="income">income</option>
        <option value="adjustment">adjustment</option>
        <option value="transfer">transfer</option>
      </TextField>
      <TextField
        label={`Full purchase amount (${currency?.code || ""})`}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        required
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
      />
      {lower ? <FinalPayment income={false} checked={final} onChange={setFinal} /> : null}
      <TextField
        type="datetime-local"
        label="Purchase date"
        helperText={timezone ? `The time in ${timezone}, your saved time zone.` : undefined}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        required
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        required
      />
      <TextField
        select
        label="Category"
        value={category}
        onChange={(e) => setCategory(Number(e.target.value))}
        required
        slotProps={{
          select: { native: true },
          inputLabel: { shrink: true },
        }}
      >
        <option value="">Choose category</option>
        {categories.filter((c) => c.type === "expense" && c.status === "active").map((c) => <option key={c.id} value={c.id}>
          {c.name}
        </option>)}
      </TextField>
      <TextField
        label="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        multiline
      />
      {!transaction ? <TextField
        select
        label="Purchase financing"
        value={financed ? "installments" : "regular"}
        onChange={(e) => setFinanced(e.target.value === "installments")}
        slotProps={{ select: { native: true } }}
      >
        <option value="regular">Regular purchase</option>
        <option value="installments">Monthly interest-free installments</option>
      </TextField> : null}
      {financed ? <>
        <TextField
          label="Installment count"
          type="number"
          value={count}
          onChange={(e) => setCount(e.target.value)}
          required
          slotProps={{ htmlInput: { min: 2, max: 120, step: 1 } }}
        />
        <TextField
          label="First billing date (optional)"
          type="date"
          value={firstDate}
          onChange={(e) => setFirstDate(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          helperText="The backend validates the first eligible period in the card’s billing timezone."
        />
      </> : null}
    </Stack>
    <ReadResult state={readState(settings)}>
      {(value) => <Typography>Billing timezone: {value.billing_timezone}
      </Typography>}
    </ReadResult>
    <ReadResult state={readState(summary)}>
      {(value) => !permitted ? <Alert severity="warning">
        {transaction?.capabilities?.edit.reason || value.capabilities.add_purchase.reason || "This purchase cannot be changed in its current state."}
      </Alert> : null}
    </ReadResult>
    {valid && !operation.locked ? <ReadResult state={readState(preview)}>
      {(value) => value ? <Stack spacing={2} role="status">
        <Typography>Full purchase: {amount} {currency?.code}
        </Typography>
        <Typography>Projected available credit: <CardAmount
          amount={value.credit_impact.projected_available_credit}
          currency={value.credit_impact}
        />
        </Typography>
        {value.schedule.map((portion) => <Typography key={portion.installment_number}>Installment {portion.installment_number}: <CardAmount amount={portion.principal_amount} currency={value.credit_impact} /> · {billingDate(portion.scheduled_billing_date)}
        </Typography>)}
      </Stack> : null}
    </ReadResult> : null}
    {operation.pending ? <Typography>Original purchase: {String(operation.pending.payload.description)} · {String(operation.pending.payload.amount)} {currency?.code}{operation.pending.payload.final_payment ? " · Final payment" : ""}.</Typography> : null}
    {operation.notice}
    <Button
      type="submit"
      variant="contained"
      disabled={!valid || !preview.value || !permitted || !operation.ready || operation.locked}
    >Save purchase</Button>
    <Button href={safeReturn(params.get("returnTo"))}>Back</Button>
    <Dialog
      open={confirmation !== undefined && confirmation === identity}
      onClose={() => setConfirmation(undefined)}
      aria-labelledby="limit-warning-title"
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id="limit-warning-title">Purchase exceeds configured credit limit</DialogTitle>
      <DialogContent>
        <Typography>This purchase would put your card <CardAmount
          amount={preview.value?.credit_impact.projected_over_limit_amount || null}
          currency={preview.value?.credit_impact || { currency_code: currency?.code || "XXX", decimal_places: currency?.decimal_places || 2 }}
        /> over its configured credit limit. Record it anyway?</Typography>
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={() => setConfirmation(undefined)}>Go back</Button>
        <Button
          disabled={operation.locked || confirmation !== identity}
          onClick={() => {
            void operation.submit(payload);
            setConfirmation(undefined);
          }}
        >Record anyway</Button>
      </DialogActions>
    </Dialog>
  </Stack>;
}
