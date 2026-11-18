import type { TimezoneOption } from "./api/models";

export function matchBrowserTimezone(options: TimezoneOption[]): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return "";
    const exact = options.find((option) => option.id === zone);
    if (exact) return exact.id;
    return options.find((option) => {
      try {
        return new Intl.DateTimeFormat("en", { timeZone: option.id })
          .resolvedOptions().timeZone === zone;
      } catch { return false; }
    })?.id ?? "";
  } catch { return ""; }
}
