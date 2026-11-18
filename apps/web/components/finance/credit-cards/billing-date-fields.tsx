"use client";
import { Alert, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import { DatePicker } from "@spendsense/financial-components";
import { billingCyclePreview, billingDate, billingMonthDate, billingRuleLabel, dueRuleFromDraft, type BillingRuleDraft } from "../../../lib/credit-cards/dates";

export function BillingDateFields({ closingDate, draft, onClosingDate, onDraft }: {
  closingDate: string; draft: BillingRuleDraft;
  onClosingDate: (value: string) => void;
  onDraft: (value: BillingRuleDraft) => void;
}) {
  const rule = dueRuleFromDraft(closingDate, draft);
  const fixed = draft.mode === "day_of_month";
  const min = billingMonthDate(closingDate, draft.monthOffset, 1);
  const max = billingMonthDate(closingDate, draft.monthOffset, 31);
  return <Stack spacing={3}>
    <DatePicker label="Statement closing date" mode="month-day" required value={closingDate}
      onChange={onClosingDate}
      helperText="Choose one billing cycle’s closing date. Its day repeats each month; shorter months use their final day." />
    <FormControl>
      <FormLabel id="payment-due-rule-label">Payment due rule</FormLabel>
      <RadioGroup aria-labelledby="payment-due-rule-label" value={draft.mode} onChange={(event) => onDraft({ ...draft, mode: event.target.value as BillingRuleDraft["mode"] })}>
        <FormControlLabel value="days_after_close" control={<Radio />} label="Days after closing" />
        <FormControlLabel value="day_of_month" control={<Radio />} label="Day of the month" />
      </RadioGroup>
    </FormControl>
    {fixed ? <>
      <TextField select label="Payment month" value={draft.monthOffset} onChange={(event) => onDraft({ ...draft, monthOffset: Number(event.target.value) as 0 | 1 })} slotProps={{ select: { native: true } }}>
        <option value={1}>Following month</option><option value={0}>Closing month</option>
      </TextField>
      <DatePicker label="Payment due date" mode="month-day" required value={draft.fixedDate}
        onChange={(value) => onDraft({ ...draft, fixedDate: value })}
        error={!!closingDate && !!draft.fixedDate && !rule}
        min={min} max={max}
        helperText={closingDate && draft.fixedDate && !rule ? "Choose a date in the selected payment month. Same-month rules must follow closing in every month, including February." : "Its day repeats in the selected payment month. Days beyond a short month use its final day."} />
    </> : <TextField label="Days after closing" type="number" required value={draft.days}
      onChange={(event) => onDraft({ ...draft, days: event.target.value })}
      slotProps={{ htmlInput: { min: 1, max: 90, step: 1 } }} helperText="1–90 calendar days. The payment day of the month may vary." />}
    {rule ? <>
      <Alert severity="info">Payment due: {billingRuleLabel(rule)}.{fixed ? " Short months use their final day." : ""}</Alert>
      <Stack spacing={1}>
        <Typography component="h3" variant="subtitle2">Next three billing cycles (example)</Typography>
        {billingCyclePreview(closingDate, rule).map((cycle) => <Typography key={cycle.closing} variant="body2">Closes {billingDate(cycle.closing)} · Due {billingDate(cycle.due)}</Typography>)}
      </Stack>
    </> : null}
  </Stack>;
}
