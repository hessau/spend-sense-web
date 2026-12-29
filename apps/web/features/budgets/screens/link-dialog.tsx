import { useEffect, useRef, useState } from "react";
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Stack, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import { ErrorNotice, Field, Loading, Validation } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { FinalPayment } from "../../../components/finance/final-payment";
import { isLower, validAmount } from "../../../lib/finance";
import { budgetApi } from "../api/budget-api";
import type { BudgetItem, LinkableTransaction, NewLink } from "../api/models";
import { useBudgetFormat } from "../logic/format";

/** Loads the transactions that fit the item, a page at a time. The API decides which ones do. */
function useLinkable(itemId: number) {
  const [rows, setRows] = useState<LinkableTransaction[]>([]);
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<unknown>();
  const live = useRef(true);
  const next = useRef(0);
  async function load() {
    setBusy(true);
    setError(undefined);
    try {
      const page = await budgetApi.linkable(itemId, next.current);
      if (!live.current) return;
      next.current += page.data.length;
      // A transaction recorded in between moves the others down, so one can arrive twice.
      setRows((shown) => [...shown, ...page.data.filter(({ id }) => !shown.some((row) => row.id === id))]);
      setMore(page.pagination.has_more);
    } catch (err) {
      if (live.current) setError(err);
    }
    if (live.current) setBusy(false);
  }
  useEffect(() => {
    live.current = true;
    next.current = 0;
    void Promise.resolve().then(() => { if (live.current) return load(); });
    return () => { live.current = false; };
    // Mounted once for each item.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { rows, more, busy, error, load };
}

/** Links part or all of a transaction to an item. Mount it when it opens. */
export function LinkDialog({ item, busy, error, onSubmit, onClose }: {
  item: BudgetItem;
  busy: boolean;
  error: unknown;
  onSubmit: (link: NewLink) => void;
  onClose: () => void;
}) {
  const { currencies } = useFinance();
  const format = useBudgetFormat();
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const list = useLinkable(item.id);
  const [chosen, setChosen] = useState<number>();
  const [amount, setAmount] = useState("");
  const [final, setFinal] = useState(false);
  const lower = isLower(amount, item.unpaid_amount);
  const [problem, setProblem] = useState<unknown>();
  const decimals = currencies.find(({ id }) => id === item.currency_id)?.decimal_places ?? 2;

  function submit() {
    const invalid = !chosen ? "Choose a transaction."
      : !validAmount(amount.trim(), decimals) ? `Enter an amount above zero with at most ${decimals} decimal places.` : undefined;
    setProblem(invalid && new Error(invalid));
    if (!invalid && chosen) onSubmit({ transaction_id: chosen, amount: amount.trim(), ...(lower && final ? { final_payment: true } : {}) });
  }
  return (
    <Dialog open fullWidth fullScreen={phone} aria-labelledby="link-title" onClose={() => { if (!busy) onClose(); }}>
      <Stack component="form" sx={{ minHeight: 0, flex: 1 }} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <DialogTitle id="link-title">Link a transaction to {item.name}</DialogTitle>
        <DialogContent>
          <Validation error={error}>
            <Stack component="fieldset" disabled={busy} spacing={3} sx={{ border: 0, p: 0, pt: 2, m: 0, minWidth: 0 }}>
              <Typography>{format.amount(item.unpaid_amount, item)} left of {format.amount(item.amount, item)}</Typography>
              {list.rows.length ? (
                <RadioGroup aria-label="Transaction" value={chosen ?? ""} onChange={(event) => {
                  const row = list.rows.find(({ id }) => id === Number(event.target.value));
                  setChosen(row?.id);
                  setAmount(row?.unlinked_amount ?? "");
                }}>
                  {list.rows.map((row) => (
                    <FormControlLabel key={row.id} value={row.id} disabled={busy} control={<Radio />} sx={{ py: 1 }} label={
                      <Box sx={{ overflowWrap: "anywhere" }}>
                        <Typography>{row.description}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {format.moment(row.transaction_date)} · {row.account_name} · {format.amount(row.unlinked_amount, item)} not linked
                        </Typography>
                      </Box>
                    } />
                  ))}
                </RadioGroup>
              ) : !list.busy && !list.error ? (
                <Typography color="text.secondary">No {item.type} in {item.currency_code} has an amount left to link.</Typography>
              ) : null}
              {list.busy ? <Loading /> : null}
              <ErrorNotice error={list.error} />
              {!list.busy && (list.more || list.error) ? <Button onClick={() => void list.load()}>{list.error ? "Try again" : "Show older transactions"}</Button> : null}
              {chosen ? <Field label="Amount to link" name="amount" required inputMode="decimal" value={amount}
                onChange={(event) => setAmount(event.target.value)} helperText="Use less if only part of it was for this" /> : null}
              {chosen && lower ? <FinalPayment income={item.type === "income"} checked={final} onChange={setFinal} /> : null}
            </Stack>
          </Validation>
        </DialogContent>
        <Stack sx={{ px: 6 }}><ErrorNotice error={problem || error} /></Stack>
        <DialogActions>
          <Button disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy || !chosen}>{busy ? "Saving…" : "Link"}</Button>
        </DialogActions>
      </Stack>
    </Dialog>
  );
}

/** Shown while it is not known whether a link was saved. Only the original request can be sent. */
export function RetryLink({ name, amount, busy, error, onRetry }: { name: string; amount: string; busy: boolean; error: unknown; onRetry: () => void }) {
  return (
    <Dialog open aria-labelledby="retry-link">
      <DialogTitle id="retry-link">Link {amount} to {name}</DialogTitle>
      <DialogContent><ErrorNotice error={error} /></DialogContent>
      <DialogActions>
        <Button variant="contained" disabled={busy} onClick={onRetry}>{busy ? "Saving…" : "Retry original request"}</Button>
      </DialogActions>
    </Dialog>
  );
}
