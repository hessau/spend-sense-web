"use client";
import { useState } from "react";
import Link from "next/link";
import { Box, Button, Chip, Stack, TextField, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { data } from "../../lib/api/browser";
import type { SummaryResponse } from "../../lib/api/models";
import { wallTime } from "../../lib/reporting-zone";
import { backwardsPeriod, dateQuery, endsBeforeStart, holdsCurrency, isZero, money } from "../../lib/finance";
import { useFinance } from "./workspace";
import { Empty, Panel, ResourceState, Select, useResource } from "./shared";
import { TransactionCards } from "./transactions";
import { UpcomingCardPayments } from "./credit-cards/dashboard";
import { isCard } from "../../lib/credit-cards/api";
export function DashboardScreen() {
  const { accounts, currencies, timezone } = useFinance();
  const [account, setAccount] = useState("");
  const [currency, setCurrency] = useState("");
  // The month it is now where the person's days are counted.
  const [from, setFrom] = useState(() => `${wallTime(timezone).slice(0, 7)}-01`);
  const [to, setTo] = useState("");
  // The API refuses a period that ends before it starts, so it is not asked for one.
  const backwards = endsBeforeStart(from, to);
  const query = dateQuery(from, backwards ? "" : to, timezone);
  if (account) query.set("account_id", account);
  if (currency) query.set("currency_id", currency);
  const result = useResource(
    () => data<SummaryResponse>(`dashboard/summary?${query}`),
    [query.toString()],
    ["dashboard"],
  );
  const code = (id: number) =>
    currencies.find((c) => c.id === id)?.code || "XXX";
  const decimals = (id: number) =>
    currencies.find((c) => c.id === id)?.decimal_places ??
    accounts.flatMap((a) => a.currencies).find((c) => c.currency_id === id)
      ?.decimal_places ??
    2;
  return (
    <Stack spacing={3}>
      <PageHeader
        eyebrow="Your financial overview"
        title="Dashboard"
        description="See where you stand, one currency at a time."
        actions={
          <Button component={Link} href="/transactions/new" variant="contained">
            Add transaction
          </Button>
        }
      />
      <Panel>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              lg: "repeat(4, 1fr)",
            },
            gap: 2,
          }}
        >
          <TextField
            type="date"
            label="From (local date)"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            label="Through (local date)"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            error={backwards}
            helperText={backwards ? backwardsPeriod : undefined}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Select
            label="Account"
            value={account}
            onChange={(v) => {
              setAccount(v);
              // The currency filter stays when the chosen account holds that currency.
              if (!holdsCurrency(accounts, v, currency)) setCurrency("");
            }}
            options={accounts}
          />
          <Select
            label="Currency"
            value={currency}
            onChange={setCurrency}
            options={
              account
                ? accounts
                    .find((a) => a.id === Number(account))
                    ?.currencies.map((c) => ({
                      id: c.currency_id,
                      name: c.code,
                    })) || []
                : currencies.map((c) => ({ id: c.id, name: c.code }))
            }
          />
        </Box>
      </Panel>
      <UpcomingCardPayments accountId={account} currencyId={currency} />
      {!accounts.length ? (
        <Empty>
          Start with your first account and its opening balances.{" "}
          <Link href="/accounts/new">Add account</Link>
        </Empty>
      ) : null}
      {backwards ? null : !result.value ? (
        <ResourceState error={result.error} reload={result.reload} />
      ) : (
        <>
          <Typography variant="body2" color="text.secondary">
            Period filters affect income, expenses, category spending, and
            recent transactions. Balances show the current ledger.{" "}
            {timezone
              ? `Time zone: ${timezone}. The dates you choose are days in it.`
              : `Reporting timezone: ${result.value.timezone}; selected dates use your local timezone.`}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
              gap: 3,
            }}
          >
            {accounts.some(isCard) ? accounts.filter((a) => !isCard(a) && (!account || a.id === Number(account))).flatMap((a) => a.currencies.filter((c) => !currency || c.currency_id === Number(currency)).map((c) => <Panel key={`${a.id}-${c.currency_id}`}><Typography>{a.name} · Cash balance</Typography><Typography>{money(c.balance, c.code, c.decimal_places)}</Typography></Panel>)) : result.value.balances_by_currency.map((c) => (
              <Panel key={c.currency_id}>
                <Stack spacing={1}>
                  <Typography color="text.secondary">
                    Current balance · {c.currency_code}
                  </Typography>
                  <Typography variant="h5">
                    {money(c.balance, c.currency_code, decimals(c.currency_id))}
                  </Typography>
                  <Button
                    component={Link}
                    href={`/accounts?currency_id=${c.currency_id}`}
                  >
                    View accounts
                  </Button>
                </Stack>
              </Panel>
            ))}
          </Box>
          <Typography component="h2" variant="h6">
            Income and expenses for this period
          </Typography>
          {/* Adjustments and transfers are neither, so a period with only those has totals of zero. */}
          {result.value.period_totals.every((t) => isZero(t.income) && isZero(t.expenses)) ? (
            <Empty>
              No income or expenses in this period. Add a transaction or change
              the filters.
            </Empty>
          ) : (
            result.value.period_totals.map((t) => (
              <Panel key={t.currency_id}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={4}>
                  <Box>
                    <Typography color="text.secondary">
                      Income · {t.currency_code}
                    </Typography>
                    <Typography variant="h6">
                      +
                      {money(
                        t.income,
                        t.currency_code,
                        decimals(t.currency_id),
                      )}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography color="text.secondary">
                      Expenses · {t.currency_code}
                    </Typography>
                    <Typography variant="h6">
                      −
                      {money(
                        t.expenses,
                        t.currency_code,
                        decimals(t.currency_id),
                      )}
                    </Typography>
                  </Box>
                </Stack>
              </Panel>
            ))
          )}
          <Typography component="h2" variant="h6">
            Spending by category
          </Typography>
          {!result.value.spending_by_category.length ? (
            <Empty>No categorized spending in this period.</Empty>
          ) : (
            <Panel>
              <Stack spacing={2}>
                {result.value.spending_by_category.map((c) => (
                  <Stack
                    key={`${c.category_id}-${c.currency_id}`}
                    direction="row"
                    spacing={2}
                    sx={{ justifyContent: "space-between" }}
                  >
                    <Button
                      component={Link}
                      href={`/transactions?${new URLSearchParams({ ...(account ? { account_id: account } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), category_id: String(c.category_id), currency_id: String(c.currency_id), type: "expense" })}`}
                      sx={{ minWidth: 0, textAlign: "left", overflowWrap: "anywhere" }}
                    >
                      {c.category_name}
                    </Button>
                    {/* A long name wraps; the amount stays on one line. */}
                    <Typography sx={{ whiteSpace: "nowrap", flexShrink: 0, overflowWrap: "normal !important" }}>
                      {money(
                        c.amount,
                        code(c.currency_id),
                        decimals(c.currency_id),
                      )}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Panel>
          )}
          <Typography component="h2" variant="h6">
            Account balances
          </Typography>
          <Panel>
            <Stack spacing={2}>
              {result.value.account_balances.filter((c) => !accounts.some((a) => a.id === c.account_id && isCard(a))).map((c) => (
                <Stack
                  key={`${c.account_id}-${c.currency_id}`}
                  direction="row"
                  spacing={2}
                  sx={{ justifyContent: "space-between" }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Button component={Link} href={`/accounts/${c.account_id}`}>
                      {accounts.find((a) => a.id === c.account_id)?.name ||
                        `Account ${c.account_id}`}
                    </Button>
                    {/* Its history still counts in the period, so it is shown rather than dropped.
                        The account itself says whether it is closed or only deactivated. */}
                    {c.active ? null : (
                      <Chip
                        size="small"
                        label={
                          accounts.find((a) => a.id === c.account_id)?.status === "closed"
                            ? "Closed"
                            : "Inactive"
                        }
                      />
                    )}
                  </Stack>
                  <Typography>
                    {money(c.balance, c.currency_code, decimals(c.currency_id))}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Panel>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography component="h2" variant="h6">
              Recent transactions
            </Typography>
            <Button
              component={Link}
              href={`/transactions?${new URLSearchParams({ ...(account ? { account_id: account } : {}), ...(currency ? { currency_id: currency } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) })}`}
            >
              View history
            </Button>
          </Stack>
          {result.value.recent_transactions.length ? (
            <TransactionCards
              rows={result.value.recent_transactions}
              returnTo="/dashboard"
            />
          ) : (
            <Empty>No recent transactions match these filters.</Empty>
          )}
        </>
      )}
    </Stack>
  );
}
