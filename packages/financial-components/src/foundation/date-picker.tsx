"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Box, Button, IconButton, InputAdornment, Popover, Stack, TextField, Typography } from "@mui/material";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import ChevronLeft from "@mui/icons-material/ChevronLeft";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { useFinancialFormatting } from "../financial-context";

export type DatePickerProps = {
  label: string;
  /** Calendar date, YYYY-MM-DD. Month/day mode retains the reference year internally. */
  value: string;
  onChange: (value: string) => void;
  mode?: "date" | "month-day";
  locale?: string;
  min?: string;
  max?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  error?: boolean;
  helperText?: ReactNode;
};

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : undefined;
}
function dateInMonth(year: number, month: number, day: number) {
  const date = new Date(0);
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCFullYear(year, month, 1);
  return new Date(date.getTime() + (day - 1) * 86_400_000);
}
function iso(date: Date) { return date.toISOString().slice(0, 10); }
function daysInMonth(year: number, month: number) { return dateInMonth(year, month + 1, 0).getUTCDate(); }

/** A controlled, theme-aware calendar; callers own validation and saved date semantics. */
export function DatePicker({ label, value, onChange, mode = "date", locale, min, max, name, required, disabled, error, helperText }: DatePickerProps) {
  const { locale: configuredLocale } = useFinancialFormatting();
  const language = locale || configuredLocale;
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [view, setView] = useState({ year: 2000, month: 0, day: 1 });
  const [yearText, setYearText] = useState("2000");
  const grid = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const selected = parseDate(value);
  const minimum = min && parseDate(min) ? min : undefined;
  const maximum = max && parseDate(max) ? max : undefined;
  const open = !!anchor;
  const yearless = mode === "month-day";
  const formatter = new Intl.DateTimeFormat(language, { timeZone: "UTC", month: "long", day: "numeric", ...(yearless ? {} : { year: "numeric" }) });
  const monthFormatter = new Intl.DateTimeFormat(language, { timeZone: "UTC", month: "long" });
  // Beside the year there is no room for a long name such as "diciembre"; the title below shows it whole.
  const shortMonth = yearless ? monthFormatter : new Intl.DateTimeFormat(language, { timeZone: "UTC", month: "short" });
  const monthName = monthFormatter.format(dateInMonth(view.year, view.month, 1));
  const monthTitle = yearless ? monthName : `${monthName} ${view.year}`;
  const allowed = (date: string) => (!minimum || date >= minimum) && (!maximum || date <= maximum);
  const monthAllowed = (year: number, month: number) => {
    const first = iso(dateInMonth(year, month, 1));
    const last = iso(dateInMonth(year, month + 1, 0));
    return (!minimum || last >= minimum) && (!maximum || first <= maximum);
  };
  function show(target: HTMLElement) {
    if (disabled) return;
    let base = selected || new Date();
    if (minimum && iso(base) < minimum) base = parseDate(minimum)!;
    if (maximum && iso(base) > maximum) base = parseDate(maximum)!;
    setYearText(String(base.getUTCFullYear()));
    setView({ year: base.getUTCFullYear(), month: base.getUTCMonth(), day: base.getUTCDate() });
    setAnchor(target);
  }
  useEffect(() => {
    if (open) {
      const target = grid.current?.querySelector<HTMLButtonElement>(`[data-day="${view.day}"]:not(:disabled)`) || grid.current?.querySelector<HTMLButtonElement>("button:not(:disabled)") || cancel.current;
      target?.focus();
    }
  }, [open, view]);
  function changeMonth(year: number, month: number) {
    const date = dateInMonth(year, month, 1);
    if (!monthAllowed(date.getUTCFullYear(), date.getUTCMonth())) return;
    const nextYear = date.getUTCFullYear();
    const nextMonth = date.getUTCMonth();
    let day = Math.min(view.day, daysInMonth(nextYear, nextMonth));
    if (!allowed(iso(dateInMonth(nextYear, nextMonth, day)))) {
      day = Array.from({ length: daysInMonth(nextYear, nextMonth) }, (_, i) => i + 1).find((d) => allowed(iso(dateInMonth(nextYear, nextMonth, d)))) || 1;
    }
    setYearText(String(nextYear));
    setView({ year: nextYear, month: nextMonth, day });
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, day: number) {
    const weekday = (dateInMonth(view.year, view.month, day).getUTCDay() + 6) % 7;
    const distance: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday };
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault(); changeMonth(view.year, view.month + (event.key === "PageUp" ? -1 : 1));
    } else if (event.key in distance) {
      event.preventDefault();
      const next = dateInMonth(view.year, view.month, day + distance[event.key]!);
      if (next.getUTCFullYear() >= 1000 && next.getUTCFullYear() <= 9999 && allowed(iso(next))) {
        setYearText(String(next.getUTCFullYear()));
        setView({ year: next.getUTCFullYear(), month: next.getUTCMonth(), day: next.getUTCDate() });
      }
    }
  }
  const count = daysInMonth(view.year, view.month);
  const start = (dateInMonth(view.year, view.month, 1).getUTCDay() + 6) % 7;
  const weeks = Math.ceil((start + count) / 7);
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(language, { timeZone: "UTC", weekday: "short" }).format(dateInMonth(2000, 0, 3 + i)));
  const previous = dateInMonth(view.year, view.month - 1, 1);
  const next = dateInMonth(view.year, view.month + 1, 1);
  return <>
    {name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
    <TextField
      fullWidth label={label} required={required} disabled={disabled} error={error} helperText={helperText}
      value={selected ? formatter.format(selected) : ""}
      onClick={(event) => show(event.currentTarget)}
      onKeyDown={(event) => {
        if (["Enter", " ", "ArrowDown"].includes(event.key)) { event.preventDefault(); show(event.currentTarget); }
      }}
      slotProps={{
        inputLabel: { shrink: true },
        input: { readOnly: true, endAdornment: <InputAdornment position="end"><IconButton
          aria-label={`Choose ${label.toLowerCase()}`} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? `${id}-calendar` : undefined}
          onClick={(event) => { event.stopPropagation(); show(event.currentTarget); }}
        ><CalendarMonthOutlined /></IconButton></InputAdornment> },
        htmlInput: { role: "combobox", "aria-autocomplete": "none", "aria-haspopup": "dialog", "aria-expanded": open, "aria-controls": open ? `${id}-calendar` : undefined }
      }}
    />
    <Popover open={open} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      slotProps={{
        paper: { sx: { width: 320, maxWidth: "calc(100vw - 24px)", p: 1.5, borderRadius: 2 } },
        transition: { onEntered: () => {
          const target = grid.current?.querySelector<HTMLButtonElement>(`[data-day="${view.day}"]:not(:disabled)`) || grid.current?.querySelector<HTMLButtonElement>("button:not(:disabled)") || cancel.current;
          target?.focus();
        } }
      }}>
      <Box role="dialog" aria-modal="true" aria-label={`Choose ${label.toLowerCase()}`} id={`${id}-calendar`}>
        <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
          <IconButton aria-label="Previous month" disabled={previous.getUTCFullYear() < 1000 || !monthAllowed(previous.getUTCFullYear(), previous.getUTCMonth())} onClick={() => changeMonth(view.year, view.month - 1)}><ChevronLeft /></IconButton>
          <TextField select label="Month" size="small" value={view.month} onChange={(event) => changeMonth(view.year, Number(event.target.value))} slotProps={{ select: { native: true } }} sx={{ flex: 1 }}>
            {Array.from({ length: 12 }, (_, month) => <option key={month} value={month} disabled={!monthAllowed(view.year, month)}>{shortMonth.format(dateInMonth(view.year, month, 1))}</option>)}
          </TextField>
          {!yearless ? <TextField label="Year" type="number" size="small" value={yearText} error={/^\d{4}$/.test(yearText) && yearText !== String(view.year)} onBlur={() => setYearText(String(view.year))} onChange={(event) => {
            setYearText(event.target.value);
            const year = Number(event.target.value); if (/^\d{4}$/.test(event.target.value) && year >= 1000 && year <= 9999) changeMonth(year, view.month);
          }} slotProps={{ htmlInput: { min: 1000, max: 9999 } }} sx={{ width: 90 }} /> : null}
          <IconButton aria-label="Next month" disabled={next.getUTCFullYear() > 9999 || !monthAllowed(next.getUTCFullYear(), next.getUTCMonth())} onClick={() => changeMonth(view.year, view.month + 1)}><ChevronRight /></IconButton>
        </Stack>
        <Typography component="h2" id={`${id}-month`} aria-live="polite" variant="subtitle2" sx={{ mb: 1, textAlign: "center", textTransform: "capitalize" }}>{monthTitle}</Typography>
        <Box role="grid" aria-labelledby={`${id}-month`} ref={grid}>
          <Box role="row" sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
            {weekdays.map((day) => <Typography key={day} role="columnheader" variant="caption" sx={{ textAlign: "center", py: 0.5 }}>{day}</Typography>)}
          </Box>
          {Array.from({ length: weeks }, (_, row) => <Box role="row" key={row} sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
            {Array.from({ length: 7 }, (_, col) => {
              const day = row * 7 + col - start + 1;
              if (day < 1 || day > count) return <Box key={col} role="gridcell" />;
              const date = iso(dateInMonth(view.year, view.month, day));
              return <Button key={col} role="gridcell" aria-label={formatter.format(dateInMonth(view.year, view.month, day))} aria-selected={date === value}
                variant={date === value ? "contained" : "text"} disabled={!allowed(date)} tabIndex={day === view.day ? 0 : -1} data-day={day}
                onKeyDown={(event) => navigate(event, day)} onClick={() => { onChange(date); setAnchor(null); }}
                sx={{ minWidth: 0, p: 0, height: 40, borderRadius: 1, color: date === value ? "primary.contrastText" : "text.primary" }}>
                {day}
              </Button>;
            })}
          </Box>)}
        </Box>
        <Stack direction="row" sx={{ mt: 1, justifyContent: "space-between" }}>
          {!required ? <Button disabled={!value} onClick={() => { onChange(""); setAnchor(null); }}>Clear</Button> : <Box />}
          <Button ref={cancel} onClick={() => setAnchor(null)}>Cancel</Button>
        </Stack>
      </Box>
    </Popover>
  </>;
}
