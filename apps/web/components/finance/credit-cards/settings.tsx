"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { BillingTimezoneField } from "../billing-timezone-field";
import type { TimezoneOption } from "../../../lib/api/models";
import type { AccountResponse, AccountType } from "../../../lib/api/models";
import { cardApi } from "../../../lib/credit-cards/api";
import { BillingDateFields } from "./billing-date-fields";
import { missingScheduleMessage, useBillingSchedule } from "./billing-schedule";
import { billingRuleLabel, emptyBillingRule } from "../../../lib/credit-cards/dates";
import { validAmount } from "../../../lib/finance";
import { cardMutationResources, refreshFinancialResources } from "../../../lib/financial-refresh";
import { useFinance } from "../workspace";
import { ErrorNotice, ResourceState, useResource } from "../shared";
import { useCardOperation, useLimitChange } from "./operation";

export function CardSetupForm({ type, onBack }: { type: AccountType; onBack: () => void }) {
  const { currencies } = useFinance();
  const router = useRouter();
  const [closingDate, setClosingDate] = useState("");
  const [timezone, setTimezone] = useState("");
  const [timezoneOptions, setTimezoneOptions] = useState<TimezoneOption[]>();
  const [timezoneDefaultAttempted, setTimezoneDefaultAttempted] = useState(false);
  const [dueDraft, setDueDraft] = useState({ ...emptyBillingRule });
  const billing = useBillingSchedule(closingDate, dueDraft);
  const [currencyId, setCurrencyId] = useState(currencies[0]?.id || 0);
  const [error, setError] = useState<unknown>();
  const currency = currencies.find((c) => c.id === currencyId);
  const operation = useCardOperation<Record<string, unknown>, AccountResponse>({
    scope: "card-setup",
    path: "accounts",
    onSuccess: (result) => {
      refreshFinancialResources(cardMutationResources.settings);
      router.push(`/accounts/${result.id}`);
    }
  });
  return <Stack
    component="form"
    spacing={3}
    sx={{ maxWidth: 720 }}
    onSubmit={(event) => {
      event.preventDefault();
      if (operation.locked) return;
      const fields = new FormData(event.currentTarget);
      const limit = String(fields.get("limit") || "").trim();
      const missing = missingScheduleMessage(billing);
      if (missing) { setError(new Error(missing)); return; }
      if (!billing.preview || !currency || (limit && !validAmount(limit, currency.decimal_places)) || !timezoneOptions?.some((option) => option.id === timezone)) {
        setError(new Error("Choose a closing date and a valid payment due rule, a currency, a valid billing timezone and a positive limit with the currency’s precision, or leave the limit empty."));
        return;
      }
      setError(undefined);
      void operation.submit({
        name: String(fields.get("name")).trim(),
        alias: String(fields.get("alias") || "").trim() || null,
        account_type_id: type.id,
        currencies: [{ currency_id: currencyId, is_primary: true, opening_balance: "0" }],
        credit_card_settings: {
          credit_limit: limit || null,
          closing_day: billing.preview.closing_day,
          due_rule: billing.preview.due_rule,
          billing_timezone: timezone
        },
      });
    }}
  >
    <PageHeader
      title="Add credit card"
      description="Track purchases, bills and payments in one card currency"
    />
    <Alert severity="info">Start with a zero-balance card. Existing debt and installment plans cannot be imported in this release. Entering them as ordinary purchases would misstate spending and bills.</Alert>
    <Stack
      component="fieldset"
      disabled={!operation.ready || operation.locked}
      spacing={3}
      sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
    >
      <TextField label="Card name" name="name" required />
      <TextField label="Alias (optional)" name="alias" />
      <TextField
        select
        label="Card currency"
        value={currencyId}
        onChange={(e) => setCurrencyId(Number(e.target.value))}
        slotProps={{ select: { native: true } }}
      >
        {currencies.map((c) => <option key={c.id} value={c.id}>
          {c.code}
        </option>)}
      </TextField>
      <TextField
        label="Credit limit (optional)"
        name="limit"
        helperText="Informational. Purchases can still be recorded after an over-limit warning."
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
      />
      <BillingDateFields closingDate={closingDate} draft={dueDraft} schedule={billing} onClosingDate={setClosingDate} onDraft={setDueDraft} />
      <BillingTimezoneField value={timezone} onChange={setTimezone} onOptions={setTimezoneOptions}
        defaultAttempted={timezoneDefaultAttempted} onDefaultAttempted={setTimezoneDefaultAttempted} />
    </Stack>
    <ErrorNotice error={error} />
    {operation.notice}
    <Stack direction="row" spacing={2}>
      <Button onClick={onBack}>Go back</Button>
      <Button type="submit" variant="contained" disabled={!operation.ready || operation.locked}>Save card</Button>
    </Stack>
  </Stack>;
}
export function CardSettingsForm({ account }: { account: AccountResponse }) {
  const settings = useResource(() => cardApi.settings(account.id), [account.id], ["cards"], true);
  const summary = useResource(() => cardApi.summary(account.id), [account.id], ["cards"], true);
  if (!settings.value) return <ResourceState error={settings.error} reload={settings.reload} />;
  const allowed = summary.value?.capabilities.edit_settings.allowed === true && !summary.error && !settings.error;
  return <Stack spacing={3}>
    <ErrorNotice error={settings.error || summary.error} />
    <CardSettingsEditor key={settings.value.version} account={account} settings={settings.value} allowed={allowed} />
    <Alert severity="info">Card name and alias editing are unavailable until recovery for metadata changes is supported.</Alert>
  </Stack>;
}
function CardSettingsEditor({ account, settings, allowed }: { account: AccountResponse; settings: import("../../../lib/credit-cards/models").CardSettings; allowed: boolean }) {
  const router = useRouter();
  const [limit, setLimit] = useState(settings.credit_limit || "");
  const [error, setError] = useState<unknown>();
  const currency = account.currencies.find((c) => c.status === "active") || account.currencies[0];
  const operation = useLimitChange(account.id, () => {
    refreshFinancialResources(cardMutationResources.settings);
    router.push(`/accounts/${account.id}`);
  });
  // Limit-only edits use exact integer minor units solely to display the new
  // configured limit against the authoritative current ledger balance.
  const preview = currency && (!limit || validAmount(limit, currency.decimal_places)) ? projectedLimit(limit, currency.balance, currency.decimal_places) : undefined;
  return <Stack
    component="form"
    spacing={3}
    sx={{ maxWidth: 720 }}
    onSubmit={(event) => {
      event.preventDefault();
      if (!allowed || operation.locked) return;
      if (!currency || (limit && !validAmount(limit, currency.decimal_places))) {
        setError(new Error("Enter a positive limit with the currency’s decimal precision or leave it empty."));
        return;
      }
      setError(undefined);
      void operation.submit({ credit_limit: limit || null, expected_version: settings.version });
    }}
  >
    <PageHeader title={`Edit ${account.name}`} description="Card settings" />
    <TextField
      label="Credit limit (optional)"
      value={limit}
      onChange={(e) => setLimit(e.target.value)}
      disabled={!allowed || !operation.ready || operation.locked}
      slotProps={{ htmlInput: { inputMode: "decimal" } }}
    />
    {preview ? <Alert severity="info">
      {preview} Currency: {currency?.code}.</Alert> : null}
    <Typography>Closes on day {settings.closing_day} · Due {billingRuleLabel(settings.due_rule)} · {settings.billing_timezone}
    </Typography>
    <Typography color="text.secondary">Billing-calendar changes and account currency changes require a supported rescheduling policy. Lowering the limit below debt is allowed and does not change debt.</Typography>
    <ErrorNotice error={error} />
    {operation.notice}
    <Button
      type="submit"
      variant="contained"
      disabled={!allowed || !operation.ready || operation.locked}
    >Save card settings</Button>
    <Button href={`/accounts/${account.id}`}>Back to card</Button>
  </Stack>;
}
function projectedLimit(limit: string, balance: string, decimals: number) {
  if (!limit) return "No configured limit. No over-limit warning will be shown.";
  const minor = (value: string) => {
    const negative = value.startsWith("-");
    const [whole = "0", fraction = ""] = value.replace(/^[+-]/, "").split(".");
    const result = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0"));
    return negative ? -result : result;
  };
  if (!validAmount(balance, decimals, false)) return "Credit projection unavailable. Refresh the account balance.";
  const remaining = minor(limit) + minor(balance);
  const amount = (value: bigint) => {
    const digits = value.toString().padStart(decimals + 1, "0");
    return decimals ? `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}` : digits;
  };
  return remaining < 0n ? `Projected over-limit amount: ${amount(-remaining)}. The limit update is allowed.` : `Projected available credit: ${amount(remaining)}. Based on the current recorded balance; the save result may change.`;
}
