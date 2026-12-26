"use client";
import { useEffect, useState } from "react";
import { ApiError } from "../../../lib/api/client";
import { cardApi } from "../../../lib/credit-cards/api";
import { dueRuleFromDraft, type BillingRuleDraft } from "../../../lib/credit-cards/dates";
import type { DueRule, SchedulePreview } from "../../../lib/credit-cards/models";

export type BillingSchedule = {
  /** The API's answer for what the form shows now; missing while it is loading or refused. */
  preview?: SchedulePreview;
  /** Why the API refuses this closing date and rule. */
  invalid?: string;
  /** The dates could not be loaded, so nobody knows yet whether the rule is valid. */
  failed: boolean;
  loading: boolean;
  retry: () => void;
};

/** Asks the API for the closing and due dates. The form never calculates them. */
export function useBillingSchedule(closingDate: string, draft: BillingRuleDraft): BillingSchedule {
  const rule = dueRuleFromDraft(closingDate, draft);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; preview?: SchedulePreview; error?: unknown }>();
  const key = rule ? JSON.stringify([closingDate, rule, attempt]) : "";
  useEffect(() => {
    if (!key) return;
    const [date, dueRule] = JSON.parse(key) as [string, DueRule];
    let current = true;
    // Wait until the user stops typing before asking.
    const timer = setTimeout(() => {
      cardApi.schedulePreview(date, dueRule).then(
        (preview) => { if (current) setAnswer({ key, preview }); },
        (error: unknown) => { if (current) setAnswer({ key, error }); },
      );
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [key]);
  const settled = key && answer?.key === key ? answer : undefined;
  const refused = settled?.error instanceof ApiError && settled.error.status === 400 ? settled.error : undefined;
  return {
    preview: settled?.preview,
    invalid: refused && (Object.values(refused.fieldErrors).flat().join(" ") || refused.message),
    failed: !!settled?.error && !refused,
    loading: !!key && !settled,
    retry: () => setAttempt((n) => n + 1),
  };
}

/** What to tell the user who continues before there are confirmed dates. */
export function missingScheduleMessage(schedule: BillingSchedule) {
  if (schedule.loading) return "The payment dates are still loading. Try again in a moment.";
  if (schedule.failed) return "The payment dates could not be loaded. Load them again before you continue.";
  return schedule.invalid;
}
