"use client";
import { useEffect, useState } from "react";
import NextLink from "next/link";
import { Alert, Box, Button, Stack } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { ErrorNotice, ResourceState, useResource } from "../../../components/finance/shared";
import { refreshFinancialResources } from "../../../lib/financial-refresh";
import { budgetApi } from "../api/budget-api";
import type { MonthBudget } from "../api/models";
import { explain } from "../logic/explain";
import { useBudgetFormat } from "../logic/format";
import { MonthView } from "./month";
import { MonthEnd } from "./month-end";
import { SetupView } from "./setup";
import { StartMonthView } from "./start-month";

/** The API decides which month it is. There is none until budgets are set up. */
async function load(): Promise<{ month?: MonthBudget }> {
  const { current_month } = await budgetApi.settings();
  return current_month ? { month: await budgetApi.month(current_month) } : {};
}

// For screen readers: the new figures are above the button that was used.
const hidden = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };

export function BudgetScreen() {
  const budget = useResource(load, [], [], true);
  const [notice, setNotice] = useState<unknown>();
  const [news, setNews] = useState<string>();
  const format = useBudgetFormat();
  const { reload } = budget;
  // The month may have ended, or changed in another tab, while this one was hidden.
  useEffect(() => {
    const shown = () => {
      if (document.visibilityState !== "visible") return;
      refreshFinancialResources(["accounts", "categories"]);
      reload();
    };
    document.addEventListener("visibilitychange", shown);
    return () => document.removeEventListener("visibilitychange", shown);
  }, [reload]);
  function finish(error?: unknown, news?: string) {
    setNews(news);
    setNotice(error ? explain(error) : undefined);
    // The refusal may be about an account or category that changed elsewhere.
    if (error) refreshFinancialResources(["accounts", "categories"]);
    reload();
  }
  const month = budget.value?.month;
  const view = { stale: budget.stale, finish };
  return (
    <Stack spacing={3}>
      <PageHeader title="Budget" eyebrow={month && format.month(month.month)}
        description="See how much money should be left at the end of the month. Plans do not move money."
        actions={month ? (
          <>
            <Button component={NextLink} href="/budgets/repeating">Repeating items</Button>
            <Button component={NextLink} href="/budgets/outlook">Next months</Button>
            <Button component={NextLink} href="/budgets/past">Past months</Button>
            <Button component={NextLink} href="/budgets/purchase">Plan a purchase</Button>
          </>
        ) : null} />
      {month ? <MonthEnd budget={month} stale={budget.stale} reload={() => finish()} /> : null}
      <ErrorNotice error={notice} />
      {news ? <Alert severity="info">{news}</Alert> : null}
      {!budget.value || budget.error ? <ResourceState error={budget.error} reload={reload} /> : null}
      <Box role="status" sx={hidden}>{budget.stale && !budget.error ? "Loading the current values" : month ? "The current values are shown" : ""}</Box>
      {!budget.value ? null
        : !month ? <SetupView {...view} />
        : month.saved ? <MonthView key={month.month} budget={month} {...view} />
        : <StartMonthView key={month.month} budget={month} {...view} />}
    </Stack>
  );
}
