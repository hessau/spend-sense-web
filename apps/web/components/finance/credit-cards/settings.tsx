"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import type { AccountResponse, AccountType } from "../../../lib/api/models";
import { cardApi } from "../../../lib/credit-cards/api";
import { validAmount } from "../../../lib/finance";
import { cardMutationResources, refreshFinancialResources } from "../../../lib/financial-refresh";
import { useFinance } from "../workspace";
import { ErrorNotice, ResourceState, useResource } from "../shared";
import { useCardOperation } from "./operation";

function validTimezone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format();
    return !!value;
  } catch {
    return false;
  }
}
export function CardSetupForm({ type, onBack }: { type: AccountType; onBack: () => void }) {
  const { currencies } = useFinance();
  const router = useRouter();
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
      const timezone = String(fields.get("timezone") || "").trim();
      if (!currency || (limit && !validAmount(limit, currency.decimal_places)) || !validTimezone(timezone)) {
        setError(new Error("Choose a currency, a valid billing timezone and a positive limit with the currency’s precision, or leave the limit empty."));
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
          closing_day: Number(fields.get("closing_day")),
          due_days_after_close: Number(fields.get("due_days")),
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
      <TextField
        label="Closing day"
        name="closing_day"
        type="number"
        required
        slotProps={{ htmlInput: { min: 1, max: 31, step: 1 } }}
        helperText="Days beyond the end of a short month use its final day."
      />
      <TextField
        label="Days from closing to payment due"
        name="due_days"
        type="number"
        required
        slotProps={{ htmlInput: { min: 1, step: 1 } }}
      />
      <TextField
        label="Billing timezone"
        name="timezone"
        required
        placeholder="America/Mexico_City"
        helperText="Use the card’s billing timezone, for example America/Mexico_City."
      />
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
    <CardSettingsEditor account={account} settings={settings.value} allowed={allowed} />
    <CardMetadataForm account={account} allowed={allowed} />
  </Stack>;
}
function CardSettingsEditor({ account, settings, allowed }: { account: AccountResponse; settings: import("../../../lib/credit-cards/models").CardSettings; allowed: boolean }) {
  const router = useRouter();
  const [limit, setLimit] = useState(settings.credit_limit || "");
  const [error, setError] = useState<unknown>();
  const currency = account.currencies.find((c) => c.status === "active") || account.currencies[0];
  const operation = useCardOperation<Record<string, unknown>, unknown>({
    scope: `card-settings:${account.id}`,
    path: `accounts/${account.id}/credit-card-settings`,
    method: "PATCH",
    onSuccess: () => {
      refreshFinancialResources(cardMutationResources.settings);
      router.push(`/accounts/${account.id}`);
    }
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
    <Typography>Closes on day {settings.closing_day} · Due {settings.due_days_after_close} calendar days after closing · {settings.billing_timezone}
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
function CardMetadataForm({ account, allowed }: { account: AccountResponse; allowed: boolean }) {
  const operation = useCardOperation<Record<string, unknown>, AccountResponse>({
    scope: `card-metadata:${account.id}`,
    path: `accounts/${account.id}`,
    method: "PATCH",
    onSuccess: () => refreshFinancialResources(cardMutationResources.settings)
  });
  return <Stack
    component="form"
    spacing={2}
    sx={{ maxWidth: 720 }}
    onSubmit={(event) => {
      event.preventDefault();
      if (!allowed) return;
      const values = new FormData(event.currentTarget);
      void operation.submit({ name: String(values.get("name")).trim(), alias: String(values.get("alias") || "").trim() || null });
    }}
  >
    <Typography component="h2" variant="h6">Card details</Typography>
    <Stack
      component="fieldset"
      spacing={2}
      disabled={!allowed || !operation.ready || operation.locked}
      sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
    >
      <TextField label="Card name" name="name" defaultValue={account.name} required />
      <TextField label="Alias (optional)" name="alias" defaultValue={account.alias || ""} />
    </Stack>
    {operation.notice}
    <Button type="submit" disabled={!allowed || !operation.ready || operation.locked}>Save card details</Button>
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
