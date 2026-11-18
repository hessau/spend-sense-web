"use client";
import { useEffect } from "react";
import type { TimezoneOption } from "../../lib/api/models";
import { data } from "../../lib/api/browser";
import { matchBrowserTimezone } from "../../lib/timezones";
import { Field, ResourceState, useResource } from "./shared";

export function BillingTimezoneField({ value, onChange, onOptions, defaultAttempted, onDefaultAttempted }: {
  value: string;
  onChange: (value: string) => void;
  onOptions: (options: TimezoneOption[] | undefined) => void;
  defaultAttempted: boolean;
  onDefaultAttempted: (attempted: boolean) => void;
}) {
  const options = useResource(() => data<TimezoneOption[]>("timezones"), []);
  useEffect(() => { onOptions(options.value); }, [options.value, onOptions]);
  useEffect(() => {
    if (!options.value || defaultAttempted) return;
    onDefaultAttempted(true);
    if (!value) onChange(matchBrowserTimezone(options.value));
  }, [options.value, defaultAttempted, value, onChange, onDefaultAttempted]);
  if (!options.value) return <ResourceState error={options.error} reload={options.reload} />;
  return <Field select label="Billing timezone" name="timezone" required value={value}
    onChange={(event) => onChange(event.target.value)}
    slotProps={{ select: { native: true } }}
    helperText="We suggest your browser’s timezone when available. Confirm it matches your card’s billing timezone before creating the card.">
    <option value="">Choose a billing timezone</option>
    {([ ["MX", "Mexico"], ["US", "United States"] ] as const).map(([code, label]) =>
      <optgroup key={code} label={label}>
        {options.value!.filter((option) => option.country_code === code).map((option) =>
          <option key={option.id} value={option.id}>{option.name} — {option.id}</option>)}
      </optgroup>)}
  </Field>;
}
