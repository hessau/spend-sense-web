import { useEffect, useRef, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import type { MonthBudget } from "../api/models";
import { lastDay, useBudgetFormat } from "../logic/format";

/** The month by this device's clock, as `YYYY-MM`. Only for this notice: the API decides which month it is. */
function monthNow(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}`;
}

/** Notices that the month has ended without asking the API. It never leaves the month by itself: someone may be typing. */
export function MonthEnd({ budget: { month, timezone }, stale, reload }: { budget: MonthBudget; stale: boolean; reload: () => void }) {
  const format = useBudgetFormat();
  const [now, setNow] = useState(() => monthNow(timezone));
  // The month this device already asked the API about, so a new month starts fresh by itself.
  const [askedFor, setAskedFor] = useState<string>();
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(monthNow(timezone)), 60_000);
    return () => clearInterval(timer);
  }, [timezone]);
  const ended = now > month;
  // Asked, answered, and the API is still in this month. Only this device thinks it ended.
  const ahead = ended && askedFor === month && !stale;
  function ask() {
    setAskedFor(month);
    line.current?.focus();
    reload();
  }
  return (
    <Box ref={line} role="status" tabIndex={-1} sx={{ outline: "none" }}>
      <Typography color={ended && !ahead ? "text.primary" : "text.secondary"}>
        {ahead
          ? `The app is still in ${format.month(month)}, although this device's clock says ${format.month(now)}.`
          : ended
            ? `${format.month(month)} has ended. These are its last figures.`
            : `This month ends on ${format.day(lastDay(month))}.`}
      </Typography>
      {/* The button goes away with the month, so the focus moves to the line. */}
      {ended ? (
        <Button disabled={stale} sx={{ ml: -2 }} onClick={ask}>
          {ahead ? "Check again" : `Show ${format.month(now)}`}
        </Button>
      ) : null}
    </Box>
  );
}
