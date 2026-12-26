"use client";
import { Alert, Button, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import { DatePicker } from "@spendsense/financial-components";
import { billingDate, billingMonthDate, billingRuleLabel, type BillingRuleDraft } from "../../../lib/credit-cards/dates";
import type { BillingSchedule } from "./billing-schedule";

export function BillingDateFields({ closingDate, draft, schedule, onClosingDate, onDraft }: {
  closingDate: string; draft: BillingRuleDraft; schedule: BillingSchedule;
  onClosingDate: (value: string) => void;
  onDraft: (value: BillingRuleDraft) => void;
}) {
  const fixed = draft.mode === "day_of_month";
  const min = billingMonthDate(closingDate, draft.monthOffset, 1);
  const max = billingMonthDate(closingDate, draft.monthOffset, 31);
  const wrongMonth = fixed && !!min && !!max && !!draft.fixedDate && (draft.fixedDate < min || draft.fixedDate > max);
  const { preview, invalid } = schedule;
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
        error={wrongMonth || !!invalid}
        min={min} max={max}
        helperText={wrongMonth ? "Choose a date in the selected payment month." : invalid || "Its day repeats in the selected payment month. Days beyond a short month use its final day."} />
    </> : <TextField label="Days after closing" type="number" required value={draft.days}
      onChange={(event) => onDraft({ ...draft, days: event.target.value })}
      error={!!invalid} slotProps={{ htmlInput: { step: 1 } }} helperText={invalid || "Calendar days. The payment day of the month may vary."} />}
    {schedule.loading ? <Typography role="status" variant="body2" color="text.secondary">Loading the payment dates…</Typography> : null}
    {schedule.failed ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={schedule.retry}>Load again</Button>}>Couldn’t load the payment dates. What you entered is still here.</Alert> : null}
    {preview ? <>
      <Alert severity="info">Payment due: {billingRuleLabel(preview.due_rule)}.{fixed ? " Short months use their final day." : ""}</Alert>
      <Stack spacing={1}>
        <Typography component="h3" variant="subtitle2">Next three billing cycles (example)</Typography>
        {preview.cycles.map((cycle) => <Typography key={cycle.closing_date} variant="body2">Closes {billingDate(cycle.closing_date)} · Due {billingDate(cycle.due_date)}</Typography>)}
      </Stack>
    </> : null}
  </Stack>;
}
