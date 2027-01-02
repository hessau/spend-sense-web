"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { cardApi } from "../../../lib/credit-cards/api";
import type { Statement } from "../../../lib/credit-cards/models";
import { isLower, isZero, validAmount } from "../../../lib/finance";
import { instantAt, wallTime } from "../../../lib/reporting-zone";
import { cardMutationResources, refreshFinancialResources } from "../../../lib/financial-refresh";
import { useFinance } from "../workspace";
import { useResource } from "../shared";
import { useCardOperation } from "./operation";
import { CardGate } from "./screens";
import { CardAmount, ReadResult, readState } from "./views";

export function CardPaymentScreen({ accountId, statementId }: { accountId: string; statementId: string }) {
  return <CardGate accountId={accountId}>
    <PaymentLoader accountId={accountId} statementId={statementId} />
  </CardGate>;
}
function PaymentLoader({ accountId, statementId }: { accountId: string; statementId: string }) {
  const result = useResource(() => cardApi.statement(accountId, statementId), [accountId, statementId], ["statements"], true);
  return <ReadResult state={readState(result)}>
    {(statement) => <PaymentForm statement={statement} />}
  </ReadResult>;
}
function PaymentForm({ statement }: { statement: Statement }) {
  const { accounts, timezone } = useFinance();
  const router = useRouter();
  const sources = accounts.filter((a) => a.id !== statement.account_id && a.status === "active" && a.category !== "credit" && a.currencies.some((c) => c.currency_id === statement.currency_id && c.status === "active"));
  const [source, setSource] = useState(sources[0]?.id || 0);
  const [amount, setAmount] = useState(statement.remaining_payment ?? "");
  const [date, setDate] = useState(() => wallTime(timezone));
  const [description, setDescription] = useState("Card payment");
  const [reviewed, setReviewed] = useState<string>();
  const payload = {
    source_account_id: source,
    amount,
    transfer_date: date ? instantAt(timezone, date) : "",
    description
  };
  // Only a hint beside the amount. The API decides whether the payment is accepted: what is left can have changed since this page was read.
  const left = statement.remaining_payment;
  const over = !!left && validAmount(amount, statement.decimal_places) && (isZero(left) || isLower(left, amount));
  const valid = sources.some((a) => a.id === source) && validAmount(amount, statement.decimal_places) && !!date && !!description.trim();
  const operation = useCardOperation<Record<string, unknown>, unknown>({
    scope: `card-payment:${statement.id}`,
    path: `statements/${statement.id}/payments`,
    onSuccess: () => {
      refreshFinancialResources(cardMutationResources.payment);
      router.push(`/accounts/${statement.account_id}/statements/${statement.id}`);
    }
  });
  const preview = useResource(async () => {
    if (!valid) return null;
    const value = await cardApi.paymentPreview(statement.id, { source_account_id: source, amount, transfer_date: payload.transfer_date });
    if (value.source_account_id !== source || value.destination_account_id !== statement.account_id || value.currency_code !== statement.currency_code || value.decimal_places !== statement.decimal_places)
      throw new Error("The payment preview does not match this statement and source account.");
    return value;
  }, [statement.id, statement.version, statement.remaining_payment, JSON.stringify(payload), valid], ["cards", "statements"]);
  const reviewIdentity = JSON.stringify({ payload, preview: preview.value });
  const reviewing = reviewed === reviewIdentity;
  // Another tab or device may have paid between the review and the confirmation. The contract
  // allows that to invalidate the review, so the figures are asked for again before committing.
  const [moved, setMoved] = useState(false);
  async function confirmPayment() {
    setMoved(false);
    let fresh;
    try {
      fresh = await cardApi.paymentPreview(statement.id, { source_account_id: source, amount, transfer_date: payload.transfer_date });
    } catch {
      // The check could not be made, so the figures on screen cannot be trusted either.
      setMoved(true);
      setReviewed(undefined);
      return;
    }
    if (JSON.stringify(fresh) !== JSON.stringify(preview.value)) {
      setMoved(true);
      setReviewed(undefined);
      preview.reload();
      return;
    }
    await operation.submit(payload);
  }
  if (statement.status !== "closed" || !statement.capabilities.record_payment.allowed) return <Stack spacing={2}>
    <Alert severity="info">
      {statement.capabilities.record_payment.reason || "Payments can only be recorded for an eligible closed statement."}
    </Alert>
    {operation.notice}
    <Button href={`/accounts/${statement.account_id}/statements/${statement.id}`}>Back to statement</Button>
  </Stack>;
  return <Stack
    component="form"
    spacing={3}
    sx={{ maxWidth: 720 }}
    onSubmit={(event) => {
      event.preventDefault();
      setMoved(false);
      if (preview.value && valid) setReviewed(reviewIdentity);
    }}
  >
    <PageHeader
      title="Record card payment"
      description={`${accounts.find((account) => account.id === statement.account_id)?.name || `Card ${statement.account_id}`} · Statement ${statement.id} · ${statement.currency_code}`}
    />
    <Typography>Remaining statement payment: <CardAmount amount={statement.remaining_payment} currency={statement} />
    </Typography>
    <Alert severity="info">This payment transfers money to the card and assigns it to this closed statement. It does not add an expense. Payments use the same currency and cannot exceed the remaining statement amount.</Alert>
    {!sources.length ? <Alert severity="warning">No eligible source account has an active {statement.currency_code} balance.</Alert> : null}
    <Stack
      component="fieldset"
      disabled={operation.locked || !operation.ready || reviewing}
      spacing={3}
      sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
    >
      <TextField
        select
        label="Source account"
        value={source}
        onChange={(e) => setSource(Number(e.target.value))}
        slotProps={{ select: { native: true } }}
      >
        {sources.map((a) => <option key={a.id} value={a.id}>
          {a.name}
        </option>)}
      </TextField>
      <TextField
        label={`Payment amount (${statement.currency_code})`}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        required
        helperText={over ? `This looks like more than is left to pay on this statement (${statement.remaining_payment} ${statement.currency_code}).` : undefined}
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
      />
      <TextField
        type="datetime-local"
        label="Payment date"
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
    </Stack>
    {valid && !operation.locked ? <ReadResult state={readState(preview)}>
      {(value) => value ? <Stack role="status" spacing={1}>
        <Typography>Source balance after payment: <CardAmount amount={value.source_balance_after} currency={value} />
        </Typography>
        <Typography>Card ledger balance after payment: <CardAmount amount={value.destination_balance_after} currency={value} />
        </Typography>
        <Typography>Intended allocation: <CardAmount amount={value.allocation_amount} currency={value} />
        </Typography>
        <Typography>Remaining statement payment: <CardAmount amount={value.remaining_payment_after} currency={value} />
        </Typography>
      </Stack> : null}
    </ReadResult> : null}
    {operation.pending ? <Typography>Original payment: {String(operation.pending.payload.amount)} {statement.currency_code} from account {String(operation.pending.payload.source_account_id)}.</Typography> : null}
    {operation.notice}
    {moved ? <Alert severity="warning">What is left to pay changed after you reviewed this payment, so it was not recorded. The figures above are the current ones. Review them again before confirming.</Alert> : null}
    {reviewing ? <>
      <Alert severity="info">Review both account effects and the intended allocation above before confirming.</Alert>
      <Stack direction="row" spacing={2}>
        <Button disabled={operation.locked} onClick={() => setReviewed(undefined)}>Go back</Button>
        <Button
          variant="contained"
          disabled={operation.locked || !preview.value}
          onClick={() => void confirmPayment()}
        >Confirm payment</Button>
      </Stack>
    </> : <Button
      type="submit"
      variant="contained"
      disabled={operation.locked || !operation.ready || !valid || !preview.value}
    >Review payment</Button>}
    <Button href={`/accounts/${statement.account_id}/statements/${statement.id}`}>Back to statement</Button>
  </Stack>;
}
