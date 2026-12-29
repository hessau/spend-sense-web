import { useState } from "react";
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import { DatePicker } from "@spendsense/financial-components";
import { ErrorNotice, Field, Validation } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { validAmount } from "../../../lib/finance";
import type { ItemType, Schedule, TemplateFields } from "../api/models";
import { lastDay, useBudgetFormat } from "../logic/format";
import { lastCurrency } from "../logic/last-currency";
import { draftOf, ScheduleFields, scheduleOf } from "./schedule-fields";

type Fields = Omit<TemplateFields, keyof Schedule>;
/** The date of one item, or on which days it repeats. */
export type When = { date: string; schedule?: undefined } | { date?: undefined; schedule: Schedule };
type Values = Fields & { currency_code?: string; expected_date?: string; schedule?: Schedule };

/**
 * One form for planning something once and for what repeats. Mount it when it opens, so that it starts
 * from the given values.
 */
export function ItemDialog({ month, addTo, wasAddedTo, kind, title, type: firstType, values, currency: usual, busy, locked = false, error, onSubmit, onClose }: {
  /** Of the date. The original request can belong to a month that has ended. */
  month?: string;
  /** The current month, when what repeats can start in it: then the person must choose. */
  addTo?: string;
  /** The choice of the original request. */
  wasAddedTo?: boolean;
  /** A new item can repeat. One that repeats already changes for its month or for good. What repeats has no date. */
  kind: "new" | "once" | "repeating" | "template";
  title: string;
  type: ItemType;
  values?: Partial<Values>;
  /** Suggested when the person has not used one yet. */
  currency?: number;
  busy: boolean;
  /** The outcome of the original request is unknown, so only that one can be sent. */
  locked?: boolean;
  error: unknown;
  onSubmit: (fields: Fields, when: When, fromNowOn: boolean, thisMonth: boolean) => void;
  onClose: () => void;
}) {
  const { categories, currencies, userId } = useFinance();
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [type, setType] = useState(firstType);
  const [name, setName] = useState(values?.name ?? "");
  const [category, setCategory] = useState<number | "">(values?.category_id ?? "");
  const [currency, setCurrency] = useState<number | "">(() => {
    if (values?.currency_id) return values.currency_id;
    const suggested = lastCurrency(userId) ?? usual;
    return currencies.find(({ id }) => id === suggested)?.id ?? "";
  });
  const [amount, setAmount] = useState(values?.amount ?? "");
  const [date, setDate] = useState(values?.expected_date ?? "");
  const [draft, setDraft] = useState(() => draftOf(values?.schedule));
  const [fromNowOn, setFromNowOn] = useState(false);
  const [thisMonth, setThisMonth] = useState(wasAddedTo);
  const format = useBudgetFormat();
  const [problem, setProblem] = useState<unknown>();
  const decimals = currencies.find(({ id }) => id === currency)?.decimal_places ?? 2;
  const native = { select: { native: true }, inputLabel: { shrink: true } };
  const codes = currencies.map(({ id, code }) => ({ id, code }));
  // An item keeps a currency that is no longer offered.
  if (values?.currency_id && values.currency_code && !codes.some(({ id }) => id === values.currency_id))
    codes.push({ id: values.currency_id, code: values.currency_code });

  const schedule = kind === "new" || kind === "template" ? scheduleOf(draft) : undefined;
  // Something of another month of the year cannot start in this one.
  const asksStart = !!addTo && !(draft.every === "year" && draft.month !== Number(addTo.slice(5)));

  function submit() {
    const invalid = !validAmount(amount.trim(), decimals) ? `Enter an amount above zero with at most ${decimals} decimal places.`
      : !schedule && !date ? "Choose the expected date."
      : asksStart && thisMonth === undefined ? "Choose when it starts."
      // Only what is changed here goes on to later months.
      : fromNowOn && values && values.type === type && values.name === name.trim() && values.category_id === category && values.currency_id === currency
        && values.amount === amount.trim() && values.expected_date === date ? "Nothing changed here, so later months would stay as they are. To change only those, use Repeating items."
      : undefined;
    setProblem(invalid && new Error(invalid));
    if (invalid) return;
    onSubmit({ type, name: name.trim(), category_id: Number(category), currency_id: Number(currency), amount: amount.trim() },
      schedule ? { schedule } : { date }, fromNowOn, asksStart && !!thisMonth);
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
              {kind === "new" || kind === "template" ? <ScheduleFields value={draft} onChange={setDraft} required={kind === "template"} /> : null}
              {month && !schedule ? <DatePicker label="Expected date" required value={date} onChange={setDate} disabled={busy || locked}
                min={`${month}-01`} max={lastDay(month)} helperText="A day in this month" /> : null}
              {kind === "repeating" && month ? (
                <FormControl component="fieldset" sx={{ minWidth: 0 }}>
                  <FormLabel component="legend">This change is for</FormLabel>
                  <RadioGroup value={fromNowOn} onChange={(event) => setFromNowOn(event.target.value === "true")}>
                    <FormControlLabel value={false} control={<Radio />} label={`Only ${format.month(month)}`} />
                    <FormControlLabel value control={<Radio />} label="From now on" />
                  </RadioGroup>
                </FormControl>
              ) : null}
              {asksStart ? (
                <FormControl component="fieldset" sx={{ minWidth: 0 }}>
                  <FormLabel component="legend">When does it start?</FormLabel>
                  <RadioGroup value={thisMonth ?? null} onChange={(event) => setThisMonth(event.target.value === "true")}>
                    <FormControlLabel value control={<Radio />} label={`This month too, ${format.month(addTo)}`} />
                    <FormControlLabel value={false} control={<Radio />} label="With the next month you start" />
                  </RadioGroup>
                </FormControl>
              ) : kind === "template" ? <Typography color="text.secondary">It counts from the next month you start. What is already planned stays as it is.</Typography> : null}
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
