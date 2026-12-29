import { Field } from "../../../components/finance/shared";
import type { Schedule } from "../api/models";
import { rhythms, useBudgetFormat } from "../logic/format";

/** What is chosen so far. The browser does not submit the form while one of them is missing. */
export type ScheduleDraft = { every: Schedule["every"] | ""; day: number | ""; second_day: number | ""; month: number | "" };

export const draftOf = (saved?: Schedule | null): ScheduleDraft =>
  ({ every: saved?.every ?? "", day: saved?.day ?? "", second_day: saved?.second_day ?? "", month: saved?.month ?? "" });

/** Nothing while it does not repeat. */
export function scheduleOf({ every, day, second_day, month }: ScheduleDraft): Schedule | undefined {
  if (!every) return undefined;
  return { every, day: Number(day), second_day: every === "half_month" ? Number(second_day) : null, month: every === "year" ? Number(month) : null };
}

const native = { select: { native: true }, inputLabel: { shrink: true } };

export function ScheduleFields({ value, onChange, required = false }: {
  value: ScheduleDraft;
  onChange: (value: ScheduleDraft) => void;
  /** It always repeats. */
  required?: boolean;
}) {
  const format = useBudgetFormat();
  const set = (changes: Partial<ScheduleDraft>) => onChange({ ...value, ...changes });
  const day = (label: string, key: "day" | "second_day", other?: number | "") => (
    <Field select label={label} name={key} required value={value[key]} slotProps={native} onChange={(event) => {
        const chosen = Number(event.target.value);
        // The second list leaves out the first day, so a second day that is now the same has to be chosen again.
        set({ [key]: chosen, ...(key === "day" && chosen === value.second_day ? { second_day: "" } : {}) });
      }}>
      <option value="" disabled>Choose a day</option>
      {Array.from({ length: 31 }, (_, i) => i + 1).filter((n) => n !== other).map((n) => <option key={n} value={n}>{format.monthDay(n)}</option>)}
    </Field>
  );
  return (
    <>
      <Field select label="Repeats" name="every" value={value.every} required={required} slotProps={native}
        onChange={(event) => set({ every: event.target.value as ScheduleDraft["every"] })}>
        <option value="" disabled={required}>{required ? "Choose how often" : "No"}</option>
        {Object.entries(rhythms).map(([every, name]) => <option key={every} value={every}>{name}</option>)}
      </Field>
      {value.every === "year" ? (
        <Field select label="Month" name="month" required value={value.month} slotProps={native} onChange={(event) => set({ month: Number(event.target.value) })}>
          <option value="" disabled>Choose a month</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{format.monthName(n)}</option>)}
        </Field>
      ) : null}
      {value.every ? day(value.every === "half_month" ? "First day" : "Day", "day") : null}
      {value.every === "half_month" ? day("Second day", "second_day", value.day) : null}
    </>
  );
}
