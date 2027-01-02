"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { data, request } from "../../lib/api/browser";
import {
  hasUnknownOutcome,
  objectPayload,
  operationStorageKey,
  readOperation,
  retainOperation,
  retryLeavesOutcomeUnknown,
  type PendingOperation,
} from "../../lib/financial-operations";
import type {
  TransactionResponse,
  TransactionListEnvelope,
  TransferResponse,
} from "../../lib/api/models";
import { instantAt, showMoment, wallTime } from "../../lib/reporting-zone";
import {
  backwardsPeriod,
  holdsCurrency,
  dateQuery,
  endsBeforeStart,
  isLower,
  LogicalSubmission,
  money,
  transferPath,
  validAmount,
  safeReturn,
} from "../../lib/finance";
import { plannedItem } from "../../lib/planned-item";
import { FinalPayment } from "./final-payment";
import { PlannedNotice } from "./planned-notice";
import { useFinance } from "./workspace";
import {
  Field as TextField,
  Empty,
  ErrorNotice,
  Panel,
  ResourceState,
  Select,
  useResource,
} from "./shared";
import { TransferForm } from "./transfers";
import { isCard } from "../../lib/credit-cards/api";
import type { CardTransaction, CardTransfer } from "../../lib/credit-cards/models";
import { CardPurchaseForm } from "./credit-cards/purchase";

export function TransactionCards({
  rows,
  returnTo = "/transactions",
}: {
  rows: TransactionResponse[];
  returnTo?: string;
}) {
  const { accounts, currencies, categories, timezone } = useFinance();
  return (
    <Stack spacing={2}>
      {rows.map((t) => {
        const c = currencies.find((c) => c.id === t.currency_id);
        const position = accounts
          .find((a) => a.id === t.account_id)
          ?.currencies.find((c) => c.currency_id === t.currency_id);
        const decrease =
          t.type === "expense" ||
          t.type === "transfer_out" ||
          t.adjustment_direction === "decrease";
        return (
          <Panel key={t.id}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ justifyContent: "space-between" }}
            >
              <Stack spacing={1}>
                <Typography sx={{ fontWeight: 700 }}>
                  <Link
                    href={`/transactions/${t.id}?returnTo=${encodeURIComponent(returnTo)}`}
                  >
                    {t.description || "Transfer"}
                  </Link>
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {showMoment(t.transaction_date, timezone)} ·{" "}
                  {accounts.find((a) => a.id === t.account_id)?.name ||
                    `Account ${t.account_id}`}
                </Typography>
                <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
                  <Chip size="small" label={t.type.replaceAll("_", " ")} />
                  {((t as CardTransaction).installment_plan?.id ?? (t as CardTransaction).installment_plan_id) ? <Link href={`/accounts/${t.account_id}/installments/${((t as CardTransaction).installment_plan?.id ?? (t as CardTransaction).installment_plan_id)}`}><Chip size="small" label="Installments · view plan" /></Link> : null}
                  {t.category_id ? (
                    <Chip
                      size="small"
                      label={
                        categories.find((c) => c.id === t.category_id)?.name ||
                        `Category ${t.category_id}`
                      }
                    />
                  ) : null}
                  {t.is_opening_balance ? (
                    <Chip size="small" label="Opening balance" />
                  ) : null}
                </Stack>
              </Stack>
              <Typography
                color={decrease ? "text.primary" : "success.main"}
                sx={{ fontWeight: 700 }}
              >
                {decrease ? "−" : "+"}
                {money(
                  t.amount,
                  c?.code || position?.code || "XXX",
                  c?.decimal_places ?? position?.decimal_places ?? 2,
                )}
              </Typography>
            </Stack>
          </Panel>
        );
      })}
    </Stack>
  );
}
export function TransactionsScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const { accounts, currencies, categories, timezone } = useFinance();
  const account = params.get("account_id") || "";
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  // The API refuses a period that ends before it starts, so it is not asked for one.
  const backwards = endsBeforeStart(params.get("from") || "", params.get("to") || "");
  const query = dateQuery(params.get("from") || "", backwards ? "" : params.get("to") || "", timezone);
  for (const key of ["account_id", "currency_id", "category_id", "type"])
    if (params.get(key)) query.set(key, params.get(key)!);
  query.set("limit", "20");
  query.set("offset", String(offset));
  query.set("sort", "date_desc");
  const result = useResource(
    () => request<TransactionListEnvelope>(`transactions?${query}`),
    [query.toString()],
    ["transactions"],
  );
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("offset");
    // The currency filter stays when the chosen account holds that currency.
    if (key === "account_id" && !holdsCurrency(accounts, value, next.get("currency_id")))
      next.delete("currency_id");
    router.replace(`/transactions?${next}`, { scroll: false });
  }
  const currencyOptions = account
    ? accounts
        .find((a) => a.id === Number(account))
        ?.currencies.map((c) => ({
          id: c.currency_id,
          name: `${c.code}${c.status === "active" ? "" : " (inactive)"}`,
        })) || []
    : currencies.map((c) => ({ id: c.id, name: c.code }));
  return (
    <Stack spacing={3}>
      <PageHeader
        title="Transactions"
        description="Follow income, expenses, transfers, and balance corrections."
        actions={
          <Button
            component={Link}
            href={`/transactions/new?returnTo=${encodeURIComponent(`/transactions?${params}`)}`}
            variant="contained"
          >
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
              lg: "repeat(3, 1fr)",
            },
            gap: 2,
          }}
        >
          <TextField
            type="date"
            label="From (local date)"
            value={params.get("from") || ""}
            onChange={(e) => filter("from", e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            label="Through (local date)"
            value={params.get("to") || ""}
            onChange={(e) => filter("to", e.target.value)}
            error={backwards}
            helperText={backwards ? backwardsPeriod : undefined}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Select
            label="Account"
            value={account}
            onChange={(v) => filter("account_id", v)}
            options={accounts}
          />
          <Select
            label="Currency"
            value={params.get("currency_id") || ""}
            onChange={(v) => filter("currency_id", v)}
            options={currencyOptions}
          />
          <Select
            label="Type"
            value={params.get("type") || ""}
            onChange={(v) => filter("type", v)}
            options={[
              "income",
              "expense",
              "adjustment",
              "transfer_in",
              "transfer_out",
            ].map((t) => ({ id: t, name: t.replaceAll("_", " ") }))}
          />
          <Select
            label="Category"
            value={params.get("category_id") || ""}
            onChange={(v) => filter("category_id", v)}
            options={categories}
          />
        </Box>
        <Button onClick={() => router.replace("/transactions")}>
          Clear filters
        </Button>
      </Panel>
      {backwards ? null : !result.value ? (
        <ResourceState error={result.error} reload={result.reload} />
      ) : (
        <>
          {result.value.data.length ? (
            <TransactionCards
              rows={result.value.data}
              returnTo={`/transactions?${params}`}
            />
          ) : (
            <Empty>
              No transactions match. Change the filters or add a transaction.
            </Empty>
          )}
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Button
              disabled={!offset}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("offset", String(Math.max(0, offset - 20)));
                router.replace(`/transactions?${next}`);
              }}
            >
              Previous
            </Button>
            <Typography>Page {Math.floor(offset / 20) + 1}</Typography>
            <Button
              disabled={!result.value.pagination.has_more}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("offset", String(offset + 20));
                router.replace(`/transactions?${next}`);
              }}
            >
              Next
            </Button>
          </Stack>
        </>
      )}
    </Stack>
  );
}
type Draft = { budget_item_id?: number; final_payment?: true } & Pick<
  TransactionResponse,
  | "account_id"
  | "currency_id"
  | "type"
  | "amount"
  | "category_id"
  | "adjustment_direction"
  | "transaction_date"
  | "description"
  | "notes"
>;
function recoverDraft(storageKey: string): {
  pending?: PendingOperation<Draft>;
  error?: unknown;
} {
  try {
    return {
      pending: readOperation(storageKey, (value): value is Draft =>
        objectPayload(value),
      ),
    };
  } catch (error) {
    return { error };
  }
}
export function TransactionForm({
  transaction,
  cancelHref,
}: {
  transaction?: TransactionResponse;
  /** Where Cancel goes instead of the list: the details, when editing. */
  cancelHref?: string;
}) {
  const { accounts, currencies, categories, refresh, cardsEnabled, userId, timezone } = useFinance();
  const params = useSearchParams();
  const router = useRouter();
  // Only creating can record something twice. The original stays in this tab until its outcome is
  // known, because an expired session leaves this page to sign in again.
  const storageKey = operationStorageKey(userId, "transaction:new");
  // Read also when the address asks for a transfer: the type can be changed back here, and the
  // form it returns to must still hold an original whose outcome is unknown.
  const [recovery] = useState(() => (transaction ? {} : recoverDraft(storageKey)));
  const recovered = recovery.pending;
  const initial = recovered?.payload || transaction;
  const available = accounts.filter((a) => a.status === "active");
  // A kept original decides for itself which item it belongs to.
  const planned = initial ? undefined : plannedItem(params, categories);
  const [budgetItem] = useState(recovered ? recovered.payload.budget_item_id : planned?.id);
  const holdsPlanned = (a: (typeof accounts)[number]) =>
    a.currencies.some((c) => c.currency_id === planned?.currency_id && c.status === "active");
  // A card has its own form, only for purchases and only when card pages are on.
  const fitsPlanned = (a: (typeof accounts)[number]) =>
    !isCard(a) || (cardsEnabled && planned?.type === "expense");
  const fitting = available.filter((a) => holdsPlanned(a) && fitsPlanned(a));
  const first =
    initial?.account_id ||
    Number(params.get("account_id")) ||
    fitting.find((a) => planned?.accounts.includes(a.id))?.id ||
    fitting[0]?.id ||
    // The same list the Account select shows below.
    (planned ? available.filter(fitsPlanned) : available)[0]?.id ||
    0;
  // A kept original does not get in the way of a transfer that was asked for.
  const [type, setType] = useState<string>(
    !transaction && params.get("type") === "transfer"
      ? "transfer"
      : initial?.type || params.get("type") || "expense",
  );
  const [accountId, setAccount] = useState(first);
  const [currencyId, setCurrency] = useState(
    initial?.currency_id ||
      planned?.currency_id ||
      accounts
        .find((a) => a.id === first)
        ?.currencies.find((c) => c.is_primary && c.status === "active")
        ?.currency_id ||
      0,
  );
  const [categoryId, setCategory] = useState<number | "">(
    initial?.category_id || planned?.category_id || "",
  );
  const [direction, setDirection] = useState(
    initial?.adjustment_direction || "increase",
  );
  const [amount, setAmount] = useState(initial?.amount || planned?.amount || "");
  const [final, setFinal] = useState(recovered?.payload.final_payment ?? false);
  // What was left to pay when the form opened. A request sent before no longer says it, so its own answer stays.
  const lower = planned ? isLower(amount, planned.amount) : !!recovered?.payload.final_payment;
  const [error, setError] = useState<unknown>(
    recovered
      ? new Error(
          "The outcome of this transaction is unknown. Retry the original request before recording another one.",
        )
      : undefined,
  );
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(!!recovered);
  const submission = useRef(new LogicalSubmission(recovered));
  const lock = useRef(false);
  const original = useRef<Record<string, unknown> | null>(
    recovered?.payload || null,
  );
  const types = budgetItem
    ? [type]
    : transaction
      ? ["income", "expense", "adjustment"]
      : ["income", "expense", "transfer", "adjustment"];
  // The address says which form this is, so Back and a reload return to it. What was typed in
  // the other form stays in this component, and comes back with the type.
  function changeType(next: string) {
    setType(next);
    setCategory("");
    if (transaction) return;
    const address = new URLSearchParams(params);
    address.set("type", next);
    router.replace(`/transactions/new?${address}`, { scroll: false });
  }
  const typeSelect = (
    <Select
      label="Transaction type"
      value={type}
      onChange={changeType}
      required
      disabled={type !== "transfer" && unknown}
      options={types.map((t) => ({ id: t, name: t }))}
    />
  );
  if (type === "transfer") return <TransferForm typeSelect={typeSelect} />;
  if (recovery.error) return <ErrorNotice error={recovery.error} />;
  const account = accounts.find((a) => a.id === accountId);
  const currency = currencies.find((c) => c.id === currencyId);
  const position = account?.currencies.find(
    (c) => c.currency_id === currencyId,
  );
  const back = safeReturn(params.get("returnTo"));
  if (account && isCard(account) && cardsEnabled && type === "expense") return <CardPurchaseForm key={`${account.id}:${transaction?.id || "new"}`} account={account} transaction={transaction} onAccount={setAccount} onType={setType} />;
  if (account && isCard(account) && !cardsEnabled) return <Alert severity="info">Card purchases are not available yet.</Alert>;
  if (account && isCard(account) && type !== "expense") return <Stack spacing={2}><Alert severity="info">Use a card purchase or incoming payment. Card income and balance corrections require an approved correction flow.</Alert>{planned ? null : <Button onClick={() => setType("expense")}>Add purchase</Button>}<Button href={`/accounts/${account.id}`}>Back to card</Button></Stack>;
  if (!available.length && !initial)
    return (
      <Empty>
        Create an active account before adding a transaction.{" "}
        <Link href="/accounts/new">Add account</Link>
      </Empty>
    );
  return (
    <Stack spacing={3} sx={{ maxWidth: 720 }}>
      <PageHeader
        title={transaction ? "Edit transaction" : "Add transaction"}
        description="Amounts are always positive. The type and adjustment direction determine the balance effect."
      />
      {budgetItem ? <PlannedNotice name={planned?.name} /> : null}
      <Panel error={error}>
        <Stack
          component="form"
          spacing={3}
          onSubmit={async (e) => {
            e.preventDefault();
            if (lock.current) return;
            setError(undefined);
            const retrying = unknown && !!original.current;
            // A retry sends the original as it was, even if the account has changed since.
            if (
              !retrying &&
              (!currency ||
                !position ||
                position.status !== "active" ||
                account?.status !== "active")
            ) {
              setError(new Error("Choose an active account and currency."));
              return;
            }
            if (
              !retrying &&
              currency &&
              !validAmount(amount, currency.decimal_places)
            ) {
              setError(
                new Error(
                  `Enter a positive amount with at most ${currency.decimal_places} decimal places.`,
                ),
              );
              return;
            }
            const form = new FormData(e.currentTarget);
            const input =
              unknown && original.current
                ? original.current
                : {
                    account_id: accountId,
                    currency_id: currencyId,
                    type,
                    amount,
                    transaction_date: instantAt(timezone, String(form.get("date"))),
                    description: String(form.get("description")).trim(),
                    notes: String(form.get("notes") || "") || null,
                    category_id:
                      type === "adjustment" ? null : Number(categoryId),
                    ...(type === "adjustment"
                      ? { adjustment_direction: direction }
                      : transaction
                        ? { adjustment_direction: null }
                        : {}),
                    ...(budgetItem ? { budget_item_id: budgetItem } : {}),
                    ...(lower && final ? { final_payment: true } : {}),
                  };
            original.current = input;
            lock.current = true;
            setBusy(true);
            try {
              const key = submission.current.begin(input);
              if (!transaction) {
                try {
                  retainOperation(storageKey, { key, payload: input });
                } catch {
                  setError(
                    new Error(
                      "This browser tab could not keep a copy for a safe retry. No request was sent.",
                    ),
                  );
                  return;
                }
              }
              await data(
                transaction ? `transactions/${transaction.id}` : "transactions",
                {
                  method: transaction ? "PATCH" : "POST",
                  json: input,
                  headers: transaction ? {} : { "Idempotency-Key": key },
                },
              );
              router.push(back);
              refresh();
              // Last, so that a failure above still retries with the original key.
              if (!transaction) sessionStorage.removeItem(storageKey);
              submission.current.resolved();
            } catch (err) {
              // Repeating an edit cannot record anything twice, so only a new one needs the retry rule.
              if (
                retrying && !transaction
                  ? retryLeavesOutcomeUnknown(err)
                  : hasUnknownOutcome(err)
              ) {
                submission.current.uncertain();
                setUnknown(true);
                setError(
                  new Error(
                    "The outcome is unknown. Keep these values and retry to resolve the original request.",
                  ),
                );
              } else {
                submission.current.resolved();
                if (!transaction) sessionStorage.removeItem(storageKey);
                setUnknown(false);
                setError(err);
              }
            } finally {
              lock.current = false;
              setBusy(false);
            }
          }}
        >
          <Box
            component="fieldset"
            disabled={busy || unknown}
            sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
          >
            <Stack spacing={3}>
              {typeSelect}
              <Select
                label="Account"
                value={accountId || ""}
                onChange={(v) => {
                  const id = Number(v);
                  setAccount(id);
                  setCurrency(
                    planned && accounts.some((a) => a.id === id && holdsPlanned(a))
                      ? planned.currency_id
                      : accounts
                          .find((a) => a.id === id)
                          ?.currencies.find(
                            (c) => c.is_primary && c.status === "active",
                          )?.currency_id || 0,
                  );
                }}
                required
                options={planned ? available.filter(fitsPlanned) : available}
              />
              <Select
                label="Currency"
                value={currencyId || ""}
                onChange={(v) => setCurrency(Number(v))}
                required
                options={(account?.currencies || [])
                  .filter((c) => c.status === "active")
                  .map((c) => ({ id: c.currency_id, name: c.code }))}
              />
              <TextField
                name="amount"
                label="Amount"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                helperText={
                  currency
                    ? `${currency.code} · Up to ${currency.decimal_places} decimal places`
                    : "Select a currency"
                }
              />
              {lower ? <FinalPayment income={type === "income"} checked={final} onChange={setFinal} /> : null}
              {type === "adjustment" ? (
                <>
                  <Select
                    label="Adjustment direction"
                    required
                    value={direction}
                    onChange={setDirection}
                    options={[
                      { id: "increase", name: "Increase — add to balance" },
                      {
                        id: "decrease",
                        name: "Decrease — subtract from balance",
                      },
                    ]}
                  />
                  <Alert severity="info">
                    This correction will{" "}
                    {direction === "increase" ? "add to" : "subtract from"} the
                    balance. It does not count as income or spending. Explain
                    the correction below.
                  </Alert>
                </>
              ) : (
                <Select
                  label="Category"
                  required
                  value={categoryId}
                  onChange={(v) => setCategory(Number(v))}
                  options={categories
                    .filter(
                      (c) =>
                        c.type === type &&
                        (c.status === "active" ||
                          (transaction?.category_id === c.id &&
                            transaction.type === type)),
                    )
                    .map((c) => ({
                      id: c.id,
                      name:
                        c.status === "active"
                          ? c.name
                          : `${c.name} (inactive historical category)`,
                      disabled: c.status !== "active",
                    }))}
                />
              )}
              <TextField
                type="datetime-local"
                name="date"
                label="Date and time (local)"
                helperText={timezone ? `The time in ${timezone}, your saved time zone.` : undefined}
                required
                defaultValue={wallTime(timezone, initial?.transaction_date)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                name="description"
                label={
                  type === "adjustment"
                    ? "Explanation for correction"
                    : "Description"
                }
                required
                slotProps={{ htmlInput: { maxLength: 300 } }}
                defaultValue={initial?.description ?? planned?.name}
              />
              <TextField
                name="notes"
                label="Notes (optional)"
                multiline
                minRows={2}
                defaultValue={initial?.notes}
              />
            </Stack>
          </Box>
          <ErrorNotice error={error} />
          <Stack direction="row" spacing={2}>
            <Button variant="contained" type="submit" disabled={busy}>
              {busy
                ? "Saving…"
                : unknown
                  ? "Retry original request"
                  : "Save transaction"}
            </Button>
            <Button component={Link} href={cancelHref ?? back} disabled={busy || unknown}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Panel>
    </Stack>
  );
}
export function TransactionDetail({
  id,
  extra,
}: {
  id: string;
  /** Shown below the details of income and expenses the person recorded. */
  extra?: (transaction: TransactionResponse) => ReactNode;
}) {
  const result = useResource(async () => {
    const transaction = await data<TransactionResponse>(`transactions/${id}`);
    const transfer = transaction.transfer_id
      ? await data<TransferResponse>(`transfers/${transaction.transfer_id}`)
      : undefined;
    return { transaction, transfer };
  }, [id], ["transactions"]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const { refresh, accounts, currencies, timezone } = useFinance();
  const router = useRouter();
  const params = useSearchParams();
  const back = safeReturn(params.get("returnTo"));
  // Editing is part of the address, so Back returns to the details and a reload stays in the form.
  const address = (edit: boolean) => {
    const next = new URLSearchParams(params);
    if (edit) next.set("edit", "1");
    else next.delete("edit");
    return `/transactions/${id}${next.size ? `?${next}` : ""}`;
  };
  if (!result.value)
    return <ResourceState error={result.error} reload={result.reload} />;
  const { transaction: t, transfer } = result.value;
  const touchesCard = accounts.some((a) => isCard(a) && (a.id === t.account_id || a.id === transfer?.source_account_id || a.id === transfer?.destination_account_id));
  const capabilities = transfer ? (transfer as CardTransfer).capabilities : (t as CardTransaction).capabilities;
  const canEdit = !touchesCard || capabilities?.edit.allowed === true;
  const canDelete = !touchesCard || capabilities?.delete.allowed === true;
  const editAsked = params.get("edit") === "1";
  const editable = canEdit && !t.is_opening_balance;
  if (editAsked && editable)
    return transfer ? (
      <TransferForm transfer={transfer} cancelHref={address(false)} />
    ) : (
      <TransactionForm transaction={t} cancelHref={address(false)} />
    );
  const code = (id: number) =>
    currencies.find((c) => c.id === id)?.code ||
    accounts.flatMap((a) => a.currencies).find((c) => c.currency_id === id)
      ?.code ||
    "XXX";
  const decimals = (id: number) =>
    currencies.find((c) => c.id === id)?.decimal_places ??
    accounts.flatMap((a) => a.currencies).find((c) => c.currency_id === id)
      ?.decimal_places ??
    2;
  return (
    <Stack spacing={3}>
      <PageHeader
        title={transfer ? "Transfer details" : "Transaction details"}
        actions={
          <>
            <Button component={Link} href={back}>
              Back to history
            </Button>
            {!t.is_opening_balance ? (
              <>
                <Button disabled={!canEdit} onClick={() => router.push(address(true))}>
                  Edit {transfer ? "transfer" : "transaction"}
                </Button>
                <Button color="error" disabled={!canDelete} onClick={() => setConfirm(true)}>
                  Delete {transfer ? "transfer" : "transaction"}
                </Button>
              </>
            ) : null}
          </>
        }
      />
      {/* An edit address that was kept or shared, for something that cannot be edited. */}
      {editAsked && !editable ? (
        <Alert severity="warning">
          {t.is_opening_balance
            ? "An opening balance cannot be edited. These are its details."
            : `This ${transfer ? "transfer" : "transaction"} cannot be edited. These are its details.`}
        </Alert>
      ) : null}
      {touchesCard && (!canEdit || !canDelete) ? <Alert severity="info">{capabilities?.edit.reason || capabilities?.delete.reason || "Card purchase and allocated-payment changes follow server lifecycle rules. Unsupported corrections are unavailable."}</Alert> : null}
      {((t as CardTransaction).installment_plan?.id ?? (t as CardTransaction).installment_plan_id) ? <Button component={Link} href={`/accounts/${t.account_id}/installments/${((t as CardTransaction).installment_plan?.id ?? (t as CardTransaction).installment_plan_id)}`}>View installment plan</Button> : null}
      {transfer ? (
        <Panel>
          <Stack spacing={2}>
            <Typography component="h2" variant="h6">
              One linked transfer
            </Typography>
            <Typography>
              From{" "}
              {accounts.find((a) => a.id === transfer.source_account_id)?.name}:
              −
              {money(
                transfer.source_amount,
                code(transfer.source_currency_id),
                decimals(transfer.source_currency_id),
              )}
            </Typography>
            <Typography>
              To{" "}
              {
                accounts.find((a) => a.id === transfer.destination_account_id)
                  ?.name
              }
              : +
              {money(
                transfer.destination_amount,
                code(transfer.destination_currency_id),
                decimals(transfer.destination_currency_id),
              )}
            </Typography>
            <Typography>
              Exchange rate: {transfer.exchange_rate}{" "}
              {code(transfer.destination_currency_id)} per 1{" "}
              {code(transfer.source_currency_id)}
            </Typography>
            <Typography>
              Date: {showMoment(transfer.transfer_date, timezone)}
            </Typography>
            {transfer.description ? (
              <Typography>Description: {transfer.description}</Typography>
            ) : null}
            {transfer.notes ? (
              <Typography>Notes: {transfer.notes}</Typography>
            ) : null}
          </Stack>
        </Panel>
      ) : (
        <>
          <TransactionCards rows={[t]} returnTo={back} />
          <Panel>
            <Stack spacing={2}>
              <Typography>Notes: {t.notes || "None"}</Typography>
              <Typography>
                Adjustment direction:{" "}
                {t.adjustment_direction || "Not applicable"}
              </Typography>
              <Typography variant="body2">
                Created {showMoment(t.created_at, timezone)} · Updated{" "}
                {showMoment(t.updated_at, timezone)}
              </Typography>
            </Stack>
          </Panel>
          {["income", "expense"].includes(t.type) && !t.is_opening_balance
            ? extra?.(t)
            : null}
        </>
      )}
      {t.is_opening_balance ? (
        <Alert severity="info">
          Opening entries are preserved. Add a balance adjustment to record a
          correction.
        </Alert>
      ) : null}
      <ErrorNotice error={error} />
      <Dialog
        open={confirm}
        onClose={() => {
          if (!busy) setConfirm(false);
        }}
        aria-labelledby="delete-title"
      >
        <DialogTitle id="delete-title">
          Delete{" "}
          {transfer ? "both linked transfer movements" : "this transaction"}?
        </DialogTitle>
        <DialogContent>
          <Typography>
            This reverses the balance effects and updates summaries.{" "}
            {transfer ? "Both sides are deleted together." : ""}
          </Typography>
          <ErrorNotice error={error} />
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirm(false)}>
            Keep {transfer ? "transfer" : "transaction"}
          </Button>
          <Button
            color="error"
            disabled={busy}
            onClick={async () => {
              if (busy) return;
              setBusy(true);
              setError(undefined);
              try {
                await request(transferPath(t), { method: "DELETE" });
                router.push(back);
                refresh();
              } catch (err) {
                setError(err);
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
