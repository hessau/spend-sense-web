"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Step, StepLabel, Stepper, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { data } from "../../lib/api/browser";
import { BillingTimezoneField } from "./billing-timezone-field";
import type { TimezoneOption } from "../../lib/api/models";
import type { AccountResponse } from "../../lib/api/models";
import { firstCashType, money, openingBalanceErrors, validAmount } from "../../lib/finance";
import { useFinance } from "./workspace";
import { ErrorNotice, Field, Panel, Select } from "./shared";
import { BillingDateFields } from "./credit-cards/billing-date-fields";
import { missingScheduleMessage, useBillingSchedule } from "./credit-cards/billing-schedule";
import { billingDate, billingRuleLabel, emptyBillingRule } from "../../lib/credit-cards/dates";
import { useCardOperation } from "./credit-cards/operation";

export function OnboardingAccountForm() {
  const { currencies, types, cardsEnabled, refresh } = useFinance();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState("");
  const [alias, setAlias] = useState("");
  const [typeId, setTypeId] = useState(firstCashType(types));
  // Nothing is chosen for the person: the first currency they tick becomes the primary one.
  const [selected, setSelected] = useState<number[]>([]);
  const [primary, setPrimary] = useState(0);
  const [balances, setBalances] = useState<Record<number, string>>({});
  const [cardCurrency, setCardCurrency] = useState(currencies[0]?.id || 0);
  const [limit, setLimit] = useState("");
  const [closingDate, setClosingDate] = useState("");
  const [dueDraft, setDueDraft] = useState({ ...emptyBillingRule });
  const [timezone, setTimezone] = useState("");
  const [timezoneOptions, setTimezoneOptions] = useState<TimezoneOption[]>();
  const [timezoneDefaultAttempted, setTimezoneDefaultAttempted] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const type = types.find((t) => t.id === typeId);
  const credit = type?.category === "credit" && cardsEnabled;
  const currency = currencies.find((c) => c.id === cardCurrency);
  const card = useCardOperation<Record<string, unknown>, AccountResponse>({
    scope: "card-setup", path: "accounts",
    onSuccess: () => { refresh(); router.push("/dashboard"); },
  });
  const billing = useBillingSchedule(closingDate, dueDraft);
  const schedule = billing.preview && { closing_day: billing.preview.closing_day, due_rule: billing.preview.due_rule };
  const locked = busy || card.locked;
  const positions = credit
    ? [{ currency_id: cardCurrency, is_primary: true, opening_balance: "0" }]
    : selected.map((id) => ({ currency_id: id, is_primary: id === primary, opening_balance: balances[id] || "0" }));
  function navigate(next: number) {
    setError(undefined);
    setStep(next);
    heading.current?.focus();
  }
  function validateSettings() {
    if (credit) {
      const missing = missingScheduleMessage(billing);
      if (missing) { setError(new Error(missing)); return false; }
      const validTimezone = timezoneOptions?.some((option) => option.id === timezone) === true;
      if (!currency || (limit.trim() && !validAmount(limit.trim(), currency.decimal_places)) || !validTimezone || !schedule) {
        setError(new Error("Choose a currency, a positive credit limit or no limit, a valid payment due rule, and a valid billing timezone."));
        return false;
      }
    } else if (!selected.length || !selected.includes(primary)) {
      setError(new Error("Choose at least one currency and one primary currency."));
      return false;
    } else {
      const wrong = openingBalanceErrors(positions, currencies);
      if (wrong) { setError(wrong); return false; }
    }
    return true;
  }
  return <Stack spacing={3} sx={{ maxWidth: 720 }}>
    <PageHeader title="Create your first account" description="Start with the account details, then set it up and review." />
    <Stepper activeStep={step} alternativeLabel>
      {["Account details", "Account settings", "Review"].map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
    </Stepper>
    <Panel error={error}>
      <Stack component="form" spacing={3} onSubmit={async (event) => {
        event.preventDefault();
        if (locked || saving.current) return;
        setError(undefined);
        if (step === 0) {
          if (!name.trim() || !type || !(["transactional", "savings"].includes(type.category) || credit)) {
            setError(new Error("Enter an account name and choose an account type.")); return;
          }
          navigate(1); return;
        }
        if (!validateSettings()) return;
        if (step === 1) { navigate(2); return; }
        const payload = { name: name.trim(), alias: alias.trim() || null, account_type_id: typeId, currencies: positions };
        if (credit) {
          await card.submit({ ...payload, credit_card_settings: { credit_limit: limit.trim() || null, ...schedule!, billing_timezone: timezone.trim() } });
        } else {
          saving.current = true; setBusy(true);
          try { await data<AccountResponse>("accounts", { method: "POST", json: payload }); refresh(); router.push("/dashboard"); }
          catch (err) { setError(err); }
          finally { saving.current = false; setBusy(false); }
        }
      }}>
        <Typography component="h2" variant="h6" tabIndex={-1} ref={heading} sx={{ outline: "none" }}>
          {step === 0 ? "Account details" : step === 1 ? credit ? "Card billing settings" : "Currencies and opening balances" : "Review your account"}
        </Typography>
        <Stack component="fieldset" disabled={locked} spacing={3} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
          {step === 0 ? <>
            <Field label="Account name" name="name" required slotProps={{ htmlInput: { maxLength: 150 } }} value={name} onChange={(e) => setName(e.target.value)} />
            <Field label="Alias (optional)" name="alias" slotProps={{ htmlInput: { maxLength: 50 } }} value={alias} onChange={(e) => setAlias(e.target.value)} />
            <Field select label="Account type" name="account_type_id" required value={typeId || ""} onChange={(e) => setTypeId(Number(e.target.value))} slotProps={{ select: { native: true } }}>
              <option value="" disabled>Choose an account type</option>
              {types.filter((t) => ["transactional", "savings"].includes(t.category) || (cardsEnabled && t.category === "credit")).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Field>
            <Typography color="text.secondary">Next, you’ll set up {credit ? "the card currency and billing schedule" : "currencies and opening balances"}.</Typography>
            {credit ? <Alert severity="info">Start with a zero-balance card. Existing debt and installment plans cannot be imported in this release.</Alert> : null}
          </> : null}
          {step === 1 ? <>
            <Typography color="text.secondary">{name.trim()} · {type?.name}</Typography>
            {credit ? <>
              <Field select label="Card currency" required value={cardCurrency || ""} onChange={(e) => setCardCurrency(Number(e.target.value))} slotProps={{ select: { native: true } }}>
                {currencies.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
              </Field>
              <Field label="Credit limit (optional)" value={limit} onChange={(e) => setLimit(e.target.value)} inputMode="decimal" helperText="Informational. Purchases can still be recorded after an over-limit warning." />
              <BillingDateFields closingDate={closingDate} draft={dueDraft} schedule={billing} onClosingDate={setClosingDate} onDraft={setDueDraft} />
              <BillingTimezoneField value={timezone} onChange={setTimezone} onOptions={setTimezoneOptions}
                defaultAttempted={timezoneDefaultAttempted} onDefaultAttempted={setTimezoneDefaultAttempted} />
            </> : <>
              <Alert severity="info">Opening balances create adjustment entries in your history. Enter zero, positive, or negative balances.</Alert>
              <Box component="fieldset" sx={{ borderColor: "divider", borderRadius: 2 }}>
                <legend>Supported currencies</legend>
                <Stack spacing={2}>{currencies.map((c) => <Stack key={c.id} spacing={1}>
                  <FormControlLabel label={`${c.code} — ${c.name}`} control={<Checkbox checked={selected.includes(c.id)} onChange={(_, checked) => {
                    const next = checked ? [...selected, c.id] : selected.filter((id) => id !== c.id);
                    setSelected(next); if (!next.includes(primary)) setPrimary(next[0] || 0);
                  }} />}/>
                  {selected.includes(c.id) ? <Field label={`${c.code} opening balance`} name={`opening_${c.id}`} required value={balances[c.id] || "0"} onChange={(e) => setBalances({ ...balances, [c.id]: e.target.value })} inputMode="decimal" helperText={`${c.decimal_places} decimal places`} /> : null}
                </Stack>)}</Stack>
              </Box>
              {selected.length ? <Select label="Primary currency" required value={primary || ""} onChange={(value) => setPrimary(Number(value))} options={currencies.filter((c) => selected.includes(c.id)).map((c) => ({ id: c.id, name: c.code }))} /> : null}
            </>}
          </> : null}
          {step === 2 ? <>
            <Box component="dl" sx={{ m: 0, "& dt": { color: "text.secondary", mt: 2 }, "& dd": { m: 0, overflowWrap: "anywhere" } }}>
              <dt>Account name</dt><dd>{name.trim()}</dd>
              {alias.trim() ? <><dt>Alias</dt><dd>{alias.trim()}</dd></> : null}
              <dt>Account type</dt><dd>{type?.name}</dd>
              <dt>Opening balances</dt>
              {positions.map((p) => {
                const c = currencies.find((c) => c.id === p.currency_id)!;
                return <dd key={c.id}>{money(p.opening_balance, c.code, c.decimal_places)} · {c.code}{p.is_primary ? " · Primary" : ""}</dd>;
              })}
              {credit ? <>
                <dt>Credit limit</dt><dd>{limit.trim() ? `${money(limit.trim(), currency!.code, currency!.decimal_places)} · ${currency!.code}` : "No configured limit"}</dd>
                <dt>Selected billing cycle</dt><dd>{billingDate(closingDate)} → {billingDate(billing.preview!.cycles[0]!.due_date)}</dd>
                <dt>Recurring billing schedule</dt><dd>Closes on day {schedule!.closing_day} each month · Payment due: {billingRuleLabel(schedule!.due_rule)}.</dd>
                <dt>Billing timezone</dt><dd>{timezone.trim()}</dd>
              </> : null}
            </Box>
            <Typography color="text.secondary">Review these details before creating your account.</Typography>
          </> : null}
        </Stack>
        <ErrorNotice error={error} />
        {card.notice}
        <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
          {step > 0 ? <Button type="button" disabled={locked} onClick={() => navigate(step - 1)}>Back</Button> : <Box />}
          <Button key={step === 2 ? "save" : "continue"} type="submit" variant="contained" disabled={locked || (credit && !card.ready)}>{busy || card.busy ? "Saving…" : step === 2 ? "Create account" : "Continue"}</Button>
        </Stack>
      </Stack>
    </Panel>
  </Stack>;
}
