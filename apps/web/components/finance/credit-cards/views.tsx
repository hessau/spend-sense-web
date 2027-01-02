"use client";

import type { ReactNode } from "react";
import { Alert, Box, Button, Chip, Divider, LinearProgress, Link, Paper, Stack, Typography } from "@mui/material";
import { PageHeader, StatCard } from "@spendsense/financial-components";
import { money } from "../../../lib/finance";
import { billingDate } from "../../../lib/credit-cards/dates";
import { getWebConfig } from "../../../lib/env";

import type { CardMoney, CardSummary, InstallmentPlan, Page, PaymentAllocation, SchedulePortion, Statement, StatementItem } from "../../../lib/credit-cards/models";

// One setting decides how dates read, as it does for money. See lib/env.ts.
const moment = (iso: string) => new Date(iso).toLocaleString(getWebConfig().locale);
const day = (iso: string) => new Date(iso).toLocaleDateString(getWebConfig().locale);

export type ReadState<T> =
  | { status: "loading" }
  | { status: "unavailable"; message: string; retry?: () => void }
  | { status: "ready"; value: T; stale?: boolean; retry?: () => void };

export function readState<T>(resource: { value?: T; error?: unknown; reload: () => void; stale?: boolean }): ReadState<T> {
  if (resource.value !== undefined) return { status: "ready", value: resource.value, stale: resource.stale, retry: resource.reload };
  if (resource.error) return {
    status: "unavailable",
    message: resource.error instanceof Error ? resource.error.message : "Card information is unavailable.",
    retry: resource.reload
  };
  return { status: "loading" };
}
export function ReadResult<T>({ state, children }: { state: ReadState<T>; children: (value: T) => ReactNode }) {
  if (state.status === "loading") return <Stack role="status" spacing={2}>
    <Typography>Loading card information…</Typography>
    <LinearProgress aria-label="Loading card information" />
  </Stack>;
  if (state.status === "unavailable") return <Alert
    severity="error"
    action={state.retry ? <Button color="inherit" onClick={state.retry}>Retry</Button> : undefined}
  >
    {state.message}
  </Alert>;
  return <Stack spacing={3}>
    {state.stale ? <Alert
      severity="warning"
      action={state.retry ? <Button color="inherit" onClick={state.retry}>Refresh</Button> : undefined}
    >This information may be out of date. Refresh before reviewing a payment.</Alert> : null}
    {children(state.value)}
  </Stack>;
}

const grid = { display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 };
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <Paper
    component="section"
    variant="outlined"
    sx={{ p: { xs: 2, sm: 3 }, minWidth: 0, overflowWrap: "anywhere" }}
  >
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        {title}
      </Typography>
      {children}
    </Stack>
  </Paper>;
}
export function CardNavigation({ accountId, current }: { accountId: number; current: "Overview" | "Statements" | "Installments" }) {
  return <Stack
    component="nav"
    aria-label="Credit card"
    direction="row"
    spacing={1}
    useFlexGap
    sx={{ flexWrap: "wrap" }}
  >
    {([["Overview", ""], ["Statements", "/statements"], ["Installments", "/installments"]] as const).map(([label, path]) => <Button
      key={label}
      href={`/accounts/${accountId}${path}`}
      aria-current={current === label ? "page" : undefined}
      variant={current === label ? "contained" : "text"}
    >
      {label}
    </Button>)}
  </Stack>;
}
export function CardAmount({ amount, currency }: { amount: string | null; currency: CardMoney }) {
  return <Typography component="span" sx={{ fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
    {amount === null ? "Not configured" : money(amount, currency.currency_code, currency.decimal_places)}
  </Typography>;
}
export function StatementStatus({ statement }: { statement: Statement }) {
  return <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
    <Chip size="small" label={statement.status === "draft" ? "Draft · estimate" : "Closed bill"} />
    {statement.status === "closed" && statement.payment_status ? <Chip size="small" label={statement.payment_status.replaceAll("_", " ")} /> : null}
    {statement.is_overdue ? <Chip size="small" color="error" label="Overdue" /> : null}
  </Stack>;
}
function StatementLink({ statement, returnTo }: { statement: Statement; returnTo?: string }) {
  return <Stack spacing={1}>
    <Link href={`/accounts/${statement.account_id}/statements/${statement.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`}>Period starting {billingDate(statement.period_start)} · closes {billingDate(statement.closing_date)}
    </Link>
    <StatementStatus statement={statement} />
    <Typography>
      {statement.status === "draft" ? "Estimated upcoming payment" : "Statement payment"}: <CardAmount
        amount={statement.status === "draft" ? statement.statement_total : statement.remaining_payment}
        currency={statement}
      /> · Due {billingDate(statement.due_date)}
    </Typography>
  </Stack>;
}
export function CardOverviewView({ name, status, summary, recentActivity, accountId }: { name: string; status: string; summary: ReadState<CardSummary>; accountId?: number; recentActivity?: ReactNode }) {
  return <Stack spacing={3} sx={{ "& h1": { overflowWrap: "anywhere" } }}>
    <PageHeader title={name} description={`Credit card · ${status}`} />
    {accountId ? <CardNavigation accountId={accountId} current="Overview" /> : null}
    <ReadResult state={summary}>
      {(s) => <>
        {!accountId ? <CardNavigation accountId={s.account_id} current="Overview" /> : null}
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {s.capabilities.add_purchase.allowed ? <Button
            variant="contained"
            href={`/transactions/new?account_id=${s.account_id}&type=expense&returnTo=${encodeURIComponent(`/accounts/${s.account_id}`)}`}
          >Add purchase</Button> : null}
          {s.next_statement?.capabilities.record_payment.allowed ? <Button href={`/accounts/${s.account_id}/statements/${s.next_statement.id}/payments/new`}>Record payment</Button> : null}
          {s.capabilities.edit_settings.allowed ? <Button href={`/accounts/${s.account_id}/edit`}>Edit card</Button> : null}
        </Stack>
        {s.is_over_limit ? <Alert severity="warning">Over configured limit by <CardAmount amount={s.over_limit_amount} currency={s} />. Recorded purchases can still be saved after review.</Alert> : null}
        <Box sx={grid}>
          <StatCard
            title="Outstanding debt"
            value={<CardAmount amount={s.outstanding_debt} currency={s} />}
            supportingText="Full recorded debt, including future installment principal"
          />
          <StatCard
            title="Available credit"
            value={<CardAmount amount={s.available_credit} currency={s} />}
            supportingText={s.credit_limit === null ? "Add an optional limit in card settings" : `Configured limit: ${money(s.credit_limit, s.currency_code, s.decimal_places)}`}
          />
          <StatCard
            title="Card credit balance"
            value={<CardAmount amount={s.card_credit_balance} currency={s} />}
            supportingText="Positive money recorded on this card"
          />
        </Box>
        <Section title="Next statement payment">
          {s.next_statement ? <StatementLink statement={s.next_statement} /> : <Typography>No unpaid closed statement.</Typography>}
        </Section>
        <Section title="Unpaid and overdue statements">
          <Typography>{s.unpaid_statement_count} unpaid statements · <CardAmount amount={s.unpaid_statement_total} currency={s} /></Typography>
          <Typography>{s.overdue_statement_count} overdue statements · <CardAmount amount={s.overdue_statement_total} currency={s} /></Typography>
          <Link href={`/accounts/${s.account_id}/statements?status=closed`}>Browse closed statements</Link>
        </Section>
        <Section title="Estimated upcoming payment">
          {s.open_statement ? <>
            <Typography>
              <CardAmount amount={s.open_statement.statement_total} currency={s.open_statement} /> · May change before closing</Typography>
            <Link href={`/accounts/${s.account_id}/statements/${s.open_statement.id}`}>Period starting {billingDate(s.open_statement.period_start)} · closes {billingDate(s.open_statement.closing_date)}
            </Link>
            <Typography color="text.secondary">Billing timezone: {s.open_statement.billing_timezone}
            </Typography>
          </> : <Typography>No open-period estimate is available.</Typography>}
        </Section>
        <Section title="Unallocated payments">
          <Typography>
            <CardAmount amount={s.unallocated_payment_amount} currency={s} /> · {s.unallocated_payment_count} payment(s)</Typography>
          <Typography color="text.secondary">Money already transferred to this card. Assign it to a closed statement without recording another transfer.</Typography>
          <Link href={`/accounts/${s.account_id}/statements`}>View statements to allocate an existing payment</Link>
        </Section>
        {recentActivity ? <Section title="Recent purchases and payments">
          {recentActivity}
        </Section> : null}
        <Typography variant="body2" color="text.secondary">Recorded card information as of {moment(s.calculated_at)}. Statement amounts are tracked obligations and are not bank-certified minimum payments.</Typography>
      </>}
    </ReadResult>
  </Stack>;
}

export function PageControls({ page, onPage }: { page: Page<unknown>; onPage: (offset: number) => void }) {
  return <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap" }}>
    <Button
      disabled={page.pagination.offset === 0}
      onClick={() => onPage(Math.max(0, page.pagination.offset - page.pagination.limit))}
    >Previous</Button>
    <Typography>Page {Math.floor(page.pagination.offset / page.pagination.limit) + 1}
    </Typography>
    <Button
      disabled={!page.pagination.has_more}
      onClick={() => onPage(page.pagination.offset + page.pagination.limit)}
    >Next</Button>
  </Stack>;
}
export function StatementsView({ accountId, state, filters, onPage, returnTo }: { accountId: number; state: ReadState<Page<Statement>>; filters?: ReactNode; returnTo?: string; onPage: (offset: number) => void }) {
  return <Stack spacing={3}>
    <PageHeader title="Statements" description="Closed bills and open-period estimates" />
    <CardNavigation accountId={accountId} current="Statements" />
    {filters}
    <ReadResult state={state}>
      {(page) => <>
        {page.data.length ? page.data.map((statement) => <Section key={statement.id} title={`Statement ${statement.id}`}>
          <StatementLink statement={statement} returnTo={returnTo} />
          <Typography>Total: <CardAmount amount={statement.statement_total} currency={statement} />
          </Typography>
          <Typography>Billing timezone: {statement.billing_timezone}
          </Typography>
        </Section>) : <Alert severity="info">No statements match these filters.</Alert>}
        <PageControls page={page} onPage={onPage} />
      </>}
    </ReadResult>
  </Stack>;
}
export function StatementDetailView({ statement, items, payments, onItemsPage, onPaymentsPage, closeAction, allocationAction, returnTo }: {
  statement: Statement; items: ReadState<Page<StatementItem>>; payments: ReadState<Page<PaymentAllocation>>;
  onItemsPage: (offset: number) => void; onPaymentsPage: (offset: number) => void; closeAction?: ReactNode; allocationAction?: ReactNode; returnTo?: string;
}) {
  const s = statement;
  const back = encodeURIComponent(`/accounts/${s.account_id}/statements/${s.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`);
  return <Stack spacing={3}>
    <PageHeader title={`Statement ${s.id}`} description={`Billing timezone: ${s.billing_timezone}`} />
    <CardNavigation accountId={s.account_id} current="Statements" />
    <StatementStatus statement={s} />
    <Link href={returnTo || `/accounts/${s.account_id}/statements`}>Back to statements</Link>
    <Typography>Period starts {billingDate(s.period_start)} · closes {billingDate(s.closing_date)} · due {billingDate(s.due_date)}
    </Typography>
    {s.status === "draft" ? <Alert severity="info">Estimated upcoming payment. Contents and amounts may change until this statement is closed.</Alert> : null}
    <Box sx={grid}>
      <StatCard
        title={s.status === "draft" ? "Estimated total" : "Statement total"}
        value={<CardAmount amount={s.statement_total} currency={s} />}
      />
      {s.status === "closed" ? <>
        <StatCard
          title="Allocated payments"
          value={<CardAmount amount={s.allocated_payments} currency={s} />}
        />
        <StatCard
          title="Remaining statement payment"
          value={<CardAmount amount={s.remaining_payment} currency={s} />}
        />
      </> : null}
    </Box>
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
      {s.status === "closed" && s.capabilities.record_payment.allowed ? <Button variant="contained" href={`/accounts/${s.account_id}/statements/${s.id}/payments/new`}>Record payment</Button> : null}
      {allocationAction}
      {closeAction}
    </Stack>
    <Section title="Purchases and installments">
      <ReadResult state={items}>
        {(page) => <>
          {page.data.length ? page.data.map((item) => <Stack key={item.id ?? `${item.purchase_transaction_id}:${item.installment_plan_id}:${item.installment_number}`} spacing={1} sx={{ py: 1 }}>
            <Link href={`/transactions/${item.purchase_transaction_id}?returnTo=${back}`}>
              {item.description}
            </Link>
            <Typography>
              {item.kind === "purchase" ? "Regular purchase" : `Installment ${item.installment_number} of ${item.installment_count}`} · <CardAmount amount={item.billed_amount} currency={s} />
            </Typography>
            {item.installment_plan_id !== null ? <Link href={`/accounts/${s.account_id}/installments/${item.installment_plan_id}?returnTo=${back}`}>View installment plan</Link> : null}
            <Divider />
          </Stack>) : <Typography>No items in this statement.</Typography>}
          <PageControls page={page} onPage={onItemsPage} />
        </>}
      </ReadResult>
    </Section>
    <Section title="Payment history">
      <ReadResult state={payments}>
        {(page) => <>
          {page.data.length ? page.data.map((p) => <Stack key={p.id} spacing={1}>
            {p.transaction_id !== null ? <Link href={`/transactions/${p.transaction_id}?returnTo=${back}`}>Payment {p.transfer_id}</Link> : <Typography>Payment {p.transfer_id} · Transfer details unavailable</Typography>}
            <Typography>
              <CardAmount amount={p.amount} currency={s} /> allocated · {p.transfer_date ? moment(p.transfer_date) : `Allocation recorded ${moment(p.created_at)}`}
            </Typography>
          </Stack>) : <Typography>No payments allocated.</Typography>}
          <PageControls page={page} onPage={onPaymentsPage} />
        </>}
      </ReadResult>
    </Section>
  </Stack>;
}
function PlanSummary({ plan }: { plan: InstallmentPlan }) {
  return <Stack spacing={1}>
    <Chip
      label={plan.status === "fully_billed" ? "Fully billed" : "Active schedule"}
      size="small"
      sx={{ alignSelf: "flex-start" }}
    />
    <Typography>Full purchase: <CardAmount amount={plan.purchase_amount} currency={plan} /> · {plan.installment_count} monthly interest-free installments</Typography>
    {plan.billed_count !== undefined && plan.remaining_scheduled_amount !== undefined ? <Typography>
      {plan.billed_count} of {plan.installment_count} billed · Remaining scheduled: <CardAmount amount={plan.remaining_scheduled_amount} currency={plan} />
    </Typography> : null}
    {plan.next_installment ? <Typography>Next scheduled portion: <CardAmount amount={plan.next_installment.principal_amount} currency={plan} /> · {billingDate(plan.next_installment.scheduled_billing_date)}
    </Typography> : null}
    <Typography variant="body2" color="text.secondary">Billing progress describes the schedule; it does not indicate how much has been paid.</Typography>
  </Stack>;
}
export function InstallmentsView({ accountId, state, filters, onPage, returnTo }: { accountId: number; state: ReadState<Page<InstallmentPlan>>; filters?: ReactNode; returnTo?: string; onPage: (offset: number) => void }) {
  return <Stack spacing={3}>
    <PageHeader
      title="Installment plans"
      description="Future scheduled commitments, separate from new spending"
    />
    <CardNavigation accountId={accountId} current="Installments" />
    {filters}
    <ReadResult state={state}>
      {(page) => <>
        {page.data.length ? page.data.map((plan) => <Section key={plan.id} title={plan.description}>
          <Link href={`/accounts/${accountId}/installments/${plan.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`}>View plan</Link>
          <Link href={`/transactions/${plan.purchase_transaction_id}?returnTo=${encodeURIComponent(returnTo || `/accounts/${accountId}/installments`)}`}>Original purchase{plan.purchase_date ? ` · ${day(plan.purchase_date)}` : ""}
          </Link>
          <PlanSummary plan={plan} />
        </Section>) : <Alert severity="info">No installment plans match these filters.</Alert>}
        <PageControls page={page} onPage={onPage} />
      </>}
    </ReadResult>
  </Stack>;
}
export function InstallmentDetailView({ plan, schedule, onPage, returnTo }: { plan: InstallmentPlan; schedule: ReadState<Page<SchedulePortion>>; returnTo?: string; onPage: (offset: number) => void }) {
  const purchaseReturn = `/accounts/${plan.account_id}/installments/${plan.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`;
  return <Stack spacing={3}>
    <PageHeader
      title={plan.description}
      description={plan.billing_timezone ? `Installment plan · Billing timezone: ${plan.billing_timezone}` : "Installment plan"}
    />
    <CardNavigation accountId={plan.account_id} current="Installments" />
    <Link href={`/transactions/${plan.purchase_transaction_id}?returnTo=${encodeURIComponent(purchaseReturn)}`}>View original purchase{plan.purchase_date ? ` · ${day(plan.purchase_date)}` : ""}
    </Link>
    <PlanSummary plan={plan} />
    <Link href={returnTo || `/accounts/${plan.account_id}/installments`}>Back to previous page</Link>
    <Section title="Billing schedule">
      <ReadResult state={schedule}>
        {(page) => <>
          {page.data.map((portion) => <Stack key={portion.installment_number} spacing={1}>
            <Typography>Installment {portion.installment_number} of {plan.installment_count} · <CardAmount amount={portion.principal_amount} currency={plan} />
            </Typography>
            <Typography>
              {billingDate(portion.scheduled_billing_date)} · {portion.is_billed ? "Billed" : "Scheduled"}
            </Typography>
            {portion.statement_id !== null ? <Link href={`/accounts/${plan.account_id}/statements/${portion.statement_id}`}>View statement</Link> : null}
            <Divider />
          </Stack>)}
          {!page.data.length ? <Typography>No schedule portions on this page.</Typography> : null}
          <PageControls page={page} onPage={onPage} />
        </>}
      </ReadResult>
    </Section>
  </Stack>;
}
