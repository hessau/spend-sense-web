import { useState } from "react";
import { Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormHelperText, Stack, useMediaQuery, useTheme } from "@mui/material";
import { DatePicker } from "@spendsense/financial-components";
import { ErrorNotice, Field, Validation } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { validAmount } from "../../../lib/finance";
import type { BudgetItem, ItemFields, ItemType, MonthBudget } from "../api/models";
import { lastDay } from "../logic/format";
import { lastCurrency } from "../logic/last-currency";

/** One form for adding and editing. Mount it when it opens, so that it starts from the given values. */
export function ItemDialog({ budget, month = budget.month, title, type: firstType, values, busy, locked = false, error, onSubmit, onClose }: {
  budget: MonthBudget;
  /** The original request can belong to a month that has ended. */
  month?: string;
  title: string;
  type: ItemType;
  values?: ItemFields | BudgetItem;
  busy: boolean;
  /** The outcome of the original request is unknown, so only that one can be sent. */
  locked?: boolean;
  error: unknown;
  onSubmit: (fields: ItemFields) => void;
  onClose: () => void;
}) {
  const { categories, currencies, userId } = useFinance();
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [type, setType] = useState(firstType);
  const [name, setName] = useState(values?.name ?? "");
  const [category, setCategory] = useState<number | "">(values?.category_id ?? "");
  const [currency, setCurrency] = useState<number | "">(() => {
    if (values) return values.currency_id;
    const suggested = lastCurrency(userId) ?? (budget.figures.length === 1 ? budget.figures[0]!.currency_id : undefined);
    return currencies.find(({ id }) => id === suggested)?.id ?? "";
  });
  const [amount, setAmount] = useState(values?.amount ?? "");
  const [date, setDate] = useState(values?.expected_date ?? "");
  const [repeats, setRepeats] = useState(values?.repeats ?? false);
  const [problem, setProblem] = useState<unknown>();
  const decimals = currencies.find(({ id }) => id === currency)?.decimal_places ?? 2;
  const native = { select: { native: true }, inputLabel: { shrink: true } };
  const codes = currencies.map(({ id, code }) => ({ id, code }));
  // An item keeps a currency that is no longer offered.
  if (values && "currency_code" in values && !codes.some(({ id }) => id === values.currency_id))
    codes.push({ id: values.currency_id, code: values.currency_code });

  function submit() {
    const invalid = !validAmount(amount.trim(), decimals) ? `Enter an amount above zero with at most ${decimals} decimal places.`
      : !date ? "Choose the expected date." : undefined;
    setProblem(invalid && new Error(invalid));
    if (invalid) return;
    onSubmit({ type, name: name.trim(), category_id: Number(category), currency_id: Number(currency), amount: amount.trim(),
      expected_date: date, included: values?.included ?? true, repeats });
  }
  return (
    <Dialog open fullWidth fullScreen={phone} aria-labelledby="item-title" onClose={() => { if (!busy && !locked) onClose(); }}>
      <Stack component="form" sx={{ minHeight: 0, flex: 1 }} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <DialogTitle id="item-title">{title}</DialogTitle>
        <DialogContent>
          <Validation error={error}>
            <Stack component="fieldset" disabled={busy || locked} spacing={4} sx={{ border: 0, p: 0, pt: 2, m: 0, minWidth: 0 }}>
              <Field select label="Type" name="type" required value={type} slotProps={native}
                onChange={(event) => { setType(event.target.value as ItemType); setCategory(""); }}>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </Field>
              <Field label="Name" name="name" required autoFocus value={name} onChange={(event) => setName(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 100, pattern: ".*\\S.*" } }} />
              <Field select label="Category" name="category_id" required value={category} slotProps={native}
                onChange={(event) => setCategory(Number(event.target.value))}>
                <option value="" disabled>Choose a category</option>
                {categories.filter((c) => c.type === type && (c.status === "active" || c.id === values?.category_id))
                  .map((c) => <option key={c.id} value={c.id}>{c.name}{c.status === "active" ? "" : " (inactive)"}</option>)}
              </Field>
              <Field select label="Currency" name="currency_id" required value={currency} slotProps={native}
                onChange={(event) => setCurrency(Number(event.target.value))}>
                <option value="" disabled>Choose a currency</option>
                {codes.map(({ id, code }) => <option key={id} value={id}>{code}</option>)}
              </Field>
              <Field label="Amount" name="amount" required inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)}
                helperText={`Up to ${decimals} decimal places`} />
              <DatePicker label="Expected date" required value={date} onChange={setDate} disabled={busy || locked}
                min={`${month}-01`} max={lastDay(month)} helperText="A day in this month" />
              <div>
                <FormControlLabel label="Repeats every month" control={
                  <Checkbox name="repeats" checked={repeats} onChange={(event) => setRepeats(event.target.checked)}
                    slotProps={{ input: { "aria-describedby": "repeats-help" } }} />} />
                <FormHelperText id="repeats-help">Each new month starts with a copy. To skip one month, exclude its copy.</FormHelperText>
              </div>
            </Stack>
          </Validation>
        </DialogContent>
        <Stack sx={{ px: 6 }}><ErrorNotice error={problem || error} /></Stack>
        <DialogActions>
          <Button disabled={busy || locked} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy}>{busy ? "Saving…" : locked ? "Retry original request" : "Save"}</Button>
        </DialogActions>
      </Stack>
    </Dialog>
  );
}
