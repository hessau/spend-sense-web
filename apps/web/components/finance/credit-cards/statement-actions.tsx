"use client";
import { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import type { Statement } from "../../../lib/credit-cards/models";
import { cardApi } from "../../../lib/credit-cards/api";
import { validAmount } from "../../../lib/finance";
import { cardMutationResources, refreshFinancialResources } from "../../../lib/financial-refresh";
import { useResource } from "../shared";
import { useCardOperation } from "./operation";
import { CardAmount, PageControls, ReadResult } from "./views";
import { readState } from "./views";

export function StatementActions({ statement }: { statement: Statement }) {
  const [action, setAction] = useState<"close" | "allocate">();
  const closing = useCardOperation<Record<string, unknown>, unknown>({
    scope: `close:${statement.id}`,
    path: `statements/${statement.id}/close`,
    onSuccess: () => {
      setAction(undefined);
      refreshFinancialResources(cardMutationResources.close);
    }
  });
  const allocating = useCardOperation<Record<string, unknown>, unknown>({
    scope: `allocate:${statement.id}`,
    path: `statements/${statement.id}/payment-allocations`,
    reusable: true,
    onSuccess: () => {
      setAction(undefined);
      refreshFinancialResources(cardMutationResources.allocation);
    }
  });
  return <>
    {!action ? <>
      {closing.notice}
      {allocating.notice}
    </> : null}
    {statement.capabilities.close.allowed ? <Button onClick={() => setAction("close")}>Review statement closure</Button> : null}
    {statement.status === "closed" && statement.capabilities.allocate_payment.allowed ? <Button onClick={() => setAction("allocate")}>Allocate existing payment</Button> : null}
    <Dialog
      open={!!action}
      onClose={() => setAction(undefined)}
      fullWidth
      maxWidth="sm"
      aria-labelledby="statement-action-title"
    >
      <DialogTitle id="statement-action-title">
        {action === "close" ? "Close statement" : "Allocate existing payment"}
      </DialogTitle>
      {action === "close" ? <CloseStatement operation={closing} statement={statement} onDone={() => setAction(undefined)} /> : action === "allocate" ? <AllocatePayment operation={allocating} statement={statement} onDone={() => setAction(undefined)} /> : null}
    </Dialog>
  </>;
}
type Operation = ReturnType<typeof useCardOperation<Record<string, unknown>, unknown>>;
function CloseStatement({ statement, onDone, operation }: { statement: Statement; onDone: () => void; operation: Operation }) {
  return <>
    <DialogContent>
      <Stack spacing={2}>
        <Typography>Closing freezes this billing period and its eligible purchases and installments.</Typography>
        <Typography>Current estimate: <CardAmount amount={statement.statement_total} currency={statement} />
        </Typography>
        <Typography>Billing timezone: {statement.billing_timezone}. The backend will validate eligibility and the statement version.</Typography>
        {operation.notice}
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button onClick={onDone}>Go back</Button>
      <Button
        disabled={!operation.ready || operation.locked}
        onClick={() => void operation.submit({ expected_version: statement.version })}
      >Close statement</Button>
    </DialogActions>
  </>;
}
function AllocatePayment({ statement, onDone, operation }: { statement: Statement; onDone: () => void; operation: Operation }) {
  const [offset, setOffset] = useState(0);
  const [transfer, setTransfer] = useState("");
  const [amount, setAmount] = useState("");
  const [review, setReview] = useState(false);
  const payments = useResource(() => cardApi.eligiblePayments(statement.account_id, `limit=20&offset=${offset}`), [statement.account_id, offset], ["allocations"]);
  return <>
    <DialogContent>
      <Stack spacing={2}>
        <Alert severity="info">This assigns money already transferred. No new transfer is created and no additional credit is released.</Alert>
        <Typography>Remaining statement payment: <CardAmount amount={statement.remaining_payment} currency={statement} />
        </Typography>
        <ReadResult state={readState(payments)}>
          {(page) => <>
            {page.data.length ? <TextField
              select
              label="Existing payment"
              value={transfer}
              disabled={operation.locked || review}
              onChange={(e) => setTransfer(e.target.value)}
              slotProps={{ select: { native: true } }}
            >
              <option value="">Choose payment</option>
              {page.data.map((p) => <option key={p.transfer_id} value={p.transfer_id}>
                {p.description || `Payment ${p.transfer_id}`} · {p.unallocated_amount} {statement.currency_code} unallocated</option>)}
            </TextField> : <Typography>No eligible unallocated payments on this page.</Typography>}
            <PageControls
              page={page}
              onPage={(value) => {
                setOffset(value);
                setTransfer("");
                setReview(false);
              }}
            />
          </>}
        </ReadResult>
        <TextField
          label={`Amount to allocate (${statement.currency_code})`}
          value={amount}
          disabled={operation.locked || review}
          onChange={(e) => setAmount(e.target.value)}
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
        {review ? <Typography role="status">Assign <CardAmount amount={amount} currency={statement} /> from payment {transfer} to statement {statement.id}.</Typography> : null}
        {operation.notice}
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button onClick={review && !operation.locked ? () => setReview(false) : onDone}>Go back</Button>
      {review ? <Button
        variant="contained"
        disabled={operation.locked}
        onClick={() => void operation.submit({ transfer_id: Number(transfer), amount, expected_version: statement.version })}
      >Confirm allocation</Button> : <Button
        disabled={!operation.ready || operation.locked || !transfer || !validAmount(amount, statement.decimal_places)}
        onClick={() => setReview(true)}
      >Review allocation</Button>}
    </DialogActions>
  </>;
}
