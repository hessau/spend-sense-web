"use client";
import { Alert, Button, Stack, TextField } from "@mui/material";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { AccountResponse, TransactionListEnvelope } from "../../../lib/api/models";
import { request } from "../../../lib/api/browser";
import { refreshFinancialResources } from "../../../lib/financial-refresh";
import { safeReturn } from "../../../lib/finance";
import { cardApi, isCard } from "../../../lib/credit-cards/api";
import type { Statement, InstallmentPlan } from "../../../lib/credit-cards/models";
import { useFinance } from "../workspace";
import { ResourceState, useResource } from "../shared";
import { CardOverviewView, InstallmentDetailView, InstallmentsView, ReadResult, StatementDetailView, StatementsView, CardAmount, readState } from "./views";
import { StatementActions } from "./statement-actions";
import { CardSettingsForm } from "./settings";
import { TransactionCards } from "../transactions";

export function CardGate({ accountId, children }: { accountId: string; children: React.ReactNode }) {
  const { accounts, cardsEnabled } = useFinance();
  if (!cardsEnabled) return <Alert severity="info">The credit-card experience is not available yet.</Alert>;
  if (!accounts.some((account) => String(account.id) === accountId && isCard(account))) return <Alert severity="error">This card is unavailable.</Alert>;
  return <>
    {children}
  </>;
}
export function CardOverviewScreen({ account, edit = false }: { account: AccountResponse; edit?: boolean }) {
  return <CardGate accountId={String(account.id)}>
    {edit ? <CardSettingsForm account={account} /> : <CardOverview account={account} />}
  </CardGate>;
}
function CardOverview({ account }: { account: AccountResponse }) {
  const summary = useResource(() => cardApi.summary(account.id), [account.id], ["cards"]);
  return <CardOverviewView
    accountId={account.id}
    name={account.name}
    status={account.status}
    summary={readState(summary)}
    recentActivity={<CardRecentActivity accountId={account.id} />}
  />;
}
function CardRecentActivity({ accountId }: { accountId: number }) {
  const recent = useResource(() => request<TransactionListEnvelope>(`transactions?account_id=${accountId}&limit=5&offset=0&sort=date_desc`), [accountId], ["transactions"]);
  return <Stack spacing={2}>
    <ReadResult state={readState(recent)}>
      {(page) => page.data.length ? <TransactionCards rows={page.data} returnTo={`/accounts/${accountId}`} /> : <Alert severity="info">No purchases or payments recorded.</Alert>}
    </ReadResult>
    <Button href={`/transactions?account_id=${accountId}`}>View all purchases and payments</Button>
  </Stack>;
}
function useListQuery() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const query = new URLSearchParams();
  for (const name of ["status"]) if (params.get(name)) query.set(name, params.get(name)!);
  query.set("limit", "20");
  const offset = Number(params.get("offset") || 0);
  query.set("offset", String(Number.isSafeInteger(offset) && offset >= 0 ? offset : 0));
  function filter(name: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value); else next.delete(name);
    if (name !== "offset") next.set("offset", "0");
    router.replace(`${path}?${next}`);
  }
  return { query: query.toString(), filter, params };
}
export function StatementsScreen({ accountId }: { accountId: string }) {
  return <CardGate accountId={accountId}>
    <StatementList accountId={accountId} />
  </CardGate>;
}
function StatementList({ accountId }: { accountId: string }) {
  const { query, filter, params } = useListQuery();
  const result = useResource(() => cardApi.statements(accountId, query), [accountId, query], ["statements"]);
  return <StatementsView
    returnTo={`/accounts/${accountId}/statements?${params}`}
    accountId={Number(accountId)}
    state={readState(result)}
    onPage={(offset) => filter("offset", String(offset))}
    filters={<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
      <TextField
        select
        label="Statement state"
        value={params.get("status") || ""}
        onChange={(e) => filter("status", e.target.value)}
        slotProps={{ select: { native: true } }}
      >
        <option value="">All states</option>
        <option value="draft">Draft</option>
        <option value="closed">Closed</option>
      </TextField>
    </Stack>}
  />;
}
export function StatementScreen({ accountId, statementId }: { accountId: string; statementId: string }) {
  return <CardGate accountId={accountId}>
    <StatementLoader accountId={accountId} statementId={statementId} />
  </CardGate>;
}
function StatementLoader({ accountId, statementId }: { accountId: string; statementId: string }) {
  const statement = useResource(() => cardApi.statement(accountId, statementId), [accountId, statementId], ["statements"], true);
  return <ReadResult state={readState(statement)}>
    {(value) => <StatementContent statement={value} />}
  </ReadResult>;
}
function StatementContent({ statement }: { statement: Statement }) {
  const { params, filter } = useListQuery();
  const itemsQuery = new URLSearchParams({ limit: "20" });
  itemsQuery.set("offset", params.get("items_offset") || "0");
  const paymentsQuery = new URLSearchParams({ limit: "20" });
  paymentsQuery.set("offset", params.get("payments_offset") || "0");
  const items = useResource(() => cardApi.items(statement.id, itemsQuery.toString()), [statement.id, itemsQuery.toString()], ["statements"]);
  const payments = useResource(() => cardApi.payments(statement.id, paymentsQuery.toString()), [statement.id, paymentsQuery.toString()], ["allocations"]);
  return <StatementDetailView
    returnTo={params.get("returnTo") ? safeReturn(params.get("returnTo")) : `/accounts/${statement.account_id}/statements`}
    statement={statement}
    items={readState(items)}
    payments={readState(payments)}
    onItemsPage={(offset) => filter("items_offset", String(offset))}
    onPaymentsPage={(offset) => filter("payments_offset", String(offset))}
    allocationAction={items.value?.statement_version === statement.version
      ? <StatementActions key={`${statement.id}:${statement.version}`} statement={statement} />
      : <Alert severity="warning" action={<Button onClick={() => { items.reload(); refreshFinancialResources(["statements"]); }}>Refresh</Button>}>Statement contents must match the reviewed version before closing or allocating.</Alert>}
  />;
}
export function InstallmentsScreen({ accountId }: { accountId: string }) {
  return <CardGate accountId={accountId}>
    <PlanList accountId={accountId} />
  </CardGate>;
}
function PlanList({ accountId }: { accountId: string }) {
  const { query, params, filter } = useListQuery();
  const result = useResource(() => cardApi.plans(accountId, query), [accountId, query], ["plans"]);
  return <InstallmentsView
    returnTo={`/accounts/${accountId}/installments?${params}`}
    accountId={Number(accountId)}
    state={readState(result)}
    onPage={(offset) => filter("offset", String(offset))}
    filters={<TextField
      select
      label="Plan state"
      value={params.get("status") || ""}
      onChange={(e) => filter("status", e.target.value)}
      slotProps={{ select: { native: true } }}
    >
      <option value="">All states</option>
      <option value="active">Active</option>
      <option value="fully_billed">Fully billed</option>
    </TextField>}
  />;
}
export function InstallmentScreen({ accountId, planId }: { accountId: string; planId: string }) {
  return <CardGate accountId={accountId}>
    <PlanLoader accountId={accountId} planId={planId} />
  </CardGate>;
}
function PlanLoader({ accountId, planId }: { accountId: string; planId: string }) {
  const result = useResource(() => cardApi.plan(accountId, planId), [accountId, planId], ["plans"]);
  return <ReadResult state={readState(result)}>
    {(plan) => <PlanContent plan={plan} />}
  </ReadResult>;
}
function PlanContent({ plan }: { plan: InstallmentPlan }) {
  const { query, filter, params } = useListQuery();
  const requestedOffset = Number(new URLSearchParams(query).get("offset") || 0);
  const schedule = plan.schedule || [];
  const offset = Math.max(0, Math.min(requestedOffset, Math.max(0, Math.floor((schedule.length - 1) / 20) * 20)));
  const page = { data: schedule.slice(offset, offset + 20), pagination: { limit: 20, offset, has_more: offset + 20 < schedule.length } };
  return <InstallmentDetailView
    returnTo={params.get("returnTo") ? safeReturn(params.get("returnTo")) : `/accounts/${plan.account_id}/installments`}
    plan={plan}
    schedule={{ status: "ready", value: page }}
    onPage={(offset) => filter("offset", String(offset))}
  />;
}
export function CardUnavailable() {
  return <ResourceState
    error={new Error("This card is unavailable.")}
    reload={() => window.location.reload()}
  />;
}

export function CardAccountTile({ account }: { account: AccountResponse }) {
  const { cardsEnabled } = useFinance();
  return cardsEnabled ? <CardAccountAmounts account={account} /> : <Alert severity="info">Card details are not available yet.</Alert>;
}
function CardAccountAmounts({ account }: { account: AccountResponse }) {
  const summary = useResource(() => cardApi.summary(account.id), [account.id], ["cards"]);
  return <ReadResult state={readState(summary)}>
    {(value) => <Stack spacing={1}>
      <span>Outstanding debt: <CardAmount amount={value.outstanding_debt} currency={value} />
      </span>
      <span>Available credit: <CardAmount amount={value.available_credit} currency={value} />
      </span>
    </Stack>}
  </ReadResult>;
}
