"use client";
import { instantAt, wallTime } from "../../lib/reporting-zone";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { data } from "../../lib/api/browser";
import {
  hasUnknownOutcome,
  objectPayload,
  readOperation,
  retainOperation,
  retryLeavesOutcomeUnknown,
  type PendingOperation,
} from "../../lib/financial-operations";
import type { CreateTransfer, TransferResponse } from "../../lib/api/models";
import {
  LogicalSubmission,
  money,
  validAmount,
  safeReturn,
} from "../../lib/finance";
import { useFinance } from "./workspace";
import {
  Field as TextField,
  Empty,
  ErrorNotice,
  Panel,
  Select,
  ResourceState,
  useResource,
} from "./shared";

type Recovery = PendingOperation<CreateTransfer>;
type Props = {
  transfer?: TransferResponse;
  /** Shown first in a new transfer, to go back to another kind of transaction. */
  typeSelect?: ReactNode;
  /** Where Cancel goes instead of the list: the details, when editing. */
  cancelHref?: string;
};
export function TransferForm({ transfer, typeSelect, cancelHref }: Props) {
  const { userId } = useFinance();
  const storageKey = `spendsense:transfer:${userId}:${transfer?.id || "new"}`;
  const recovery = useResource(
    async () => ({
      pending: readOperation(storageKey, (value): value is CreateTransfer =>
        objectPayload(value),
      ),
    }),
    [storageKey],
  );
  if (!recovery.value)
    return <ResourceState error={recovery.error} reload={recovery.reload} />;
  return (
    <TransferEditor
      transfer={transfer}
      typeSelect={typeSelect}
      cancelHref={cancelHref}
      storageKey={storageKey}
      recovered={recovery.value.pending}
    />
  );
}
function TransferEditor({
  transfer,
  typeSelect,
  cancelHref,
  storageKey,
  recovered,
}: Props & {
  storageKey: string;
  recovered?: Recovery;
}) {
  const initial = recovered?.payload || transfer;
  const { accounts, currencies, refresh, cardsEnabled, timezone } = useFinance();
  const params = useSearchParams();
  const router = useRouter();
  const back = safeReturn(params.get("returnTo"));
  const available = accounts.filter((a) => a.status === "active" && (cardsEnabled || a.category !== "credit"));
  // A card cannot be the source, so the first choice comes from the list the select shows.
  const sources = available.filter((a) => a.category !== "credit");
  const initialSource =
    initial?.source_account_id ||
    Number(params.get("account_id")) ||
    sources[0]?.id ||
    0;
  const initialDestination =
    initial?.destination_account_id ||
    available.find((a) => a.id !== initialSource)?.id ||
    initialSource;
  const primary = (id: number) =>
    accounts
      .find((a) => a.id === id)
      ?.currencies.find((c) => c.is_primary && c.status === "active")
      ?.currency_id || 0;
  const [source, setSource] = useState(initialSource);
  const [destination, setDestination] = useState(initialDestination);
  const [sourceCurrency, setSourceCurrency] = useState(
    initial?.source_currency_id || primary(initialSource),
  );
  const [destinationCurrency, setDestinationCurrency] = useState(
    initial?.destination_currency_id || primary(initialDestination),
  );
  const [sourceAmount, setSourceAmount] = useState(
    initial?.source_amount || "",
  );
  const [destinationAmount, setDestinationAmount] = useState(
    initial?.destination_amount || "",
  );
  const [rate, setRate] = useState(initial?.exchange_rate || "");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [unknown, setUnknown] = useState(!!recovered);
  const [error, setError] = useState<unknown>(
    recovered
      ? new Error(
          "A previous transfer has an unknown outcome. Retry the original request to resolve it before recording another transfer.",
        )
      : undefined,
  );
  const [preview, setPreview] = useState(!!recovered);
  const [payload, setPayload] = useState<CreateTransfer | undefined>(
    recovered?.payload,
  );
  const logical = useRef(new LogicalSubmission(recovered));
  const same = sourceCurrency === destinationCurrency;
  const sc = currencies.find((c) => c.id === sourceCurrency);
  const dc = currencies.find((c) => c.id === destinationCurrency);
  const identical = source === destination && same;
  const positions = (id: number) =>
    accounts
      .find((a) => a.id === id)
      ?.currencies.filter((c) => c.status === "active")
      .map((c) => ({ id: c.currency_id, name: c.code })) || [];
  async function save() {
    if (lock.current || !payload) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const key = logical.current.begin(payload);
      try {
        retainOperation(storageKey, { key, payload });
      } catch {
        setError(
          new Error(
            "This browser tab could not keep a copy for a safe retry. No request was sent.",
          ),
        );
        return;
      }
      await data(transfer ? `transfers/${transfer.id}` : "transfers", {
        method: transfer ? "PATCH" : "POST",
        json: payload,
        headers: transfer ? {} : { "Idempotency-Key": key },
      });
      router.push(back);
      refresh();
      // Last, so that a failure above still retries with the original key.
      sessionStorage.removeItem(storageKey);
      logical.current.resolved();
    } catch (err) {
      // Repeating an edit cannot record anything twice, so only a new transfer needs the retry rule.
      if (
        unknown && !transfer
          ? retryLeavesOutcomeUnknown(err)
          : hasUnknownOutcome(err)
      ) {
        logical.current.uncertain();
        setUnknown(true);
        setError(
          new Error(
            "The outcome is unknown because the response was lost. Balances may have changed. Retry this original request with its same key to resolve the outcome. The original request is retained in this browser tab until its outcome is resolved.",
          ),
        );
      } else {
        logical.current.resolved();
        sessionStorage.removeItem(storageKey);
        setUnknown(false);
        setError(err);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!available.length && !recovered)
    return (
      <Empty>
        Create an active account before recording a transfer.{" "}
        <Link href="/accounts/new">Add account</Link>
      </Empty>
    );
  return (
    <Stack spacing={3} sx={{ maxWidth: 800 }}>
      <PageHeader
        title={transfer ? "Edit linked transfer" : "Transfer between accounts"}
        description="Move money between your accounts, or exchange currencies within one account. Transfers do not count as income or spending."
      />
      <Panel error={error}>
        <Stack
          component="form"
          spacing={3}
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            if (accounts.find((a) => a.id === source)?.category === "credit" || (accounts.find((a) => a.id === destination)?.category === "credit" && !same)) {
              setError(new Error("Card payments require a different owned source account and matching currencies. Card cash advances are unavailable."));
              return;
            }
            if (
              !sc ||
              !dc ||
              identical ||
              !validAmount(sourceAmount, sc.decimal_places) ||
              !validAmount(
                same ? sourceAmount : destinationAmount,
                dc.decimal_places,
              ) ||
              (!same && !validAmount(rate, 10))
            ) {
              setError(
                new Error(
                  "Choose different account-currency pairs and positive amounts within each currency’s precision. Cross-currency transfers also need a positive exchange rate.",
                ),
              );
              return;
            }
            if (
              !positions(source).some((c) => c.id === sourceCurrency) ||
              !positions(destination).some((c) => c.id === destinationCurrency)
            ) {
              setError(new Error("Choose active currencies for each account."));
              return;
            }
            const form = new FormData(e.currentTarget);
            setPayload({
              source_account_id: source,
              source_currency_id: sourceCurrency,
              source_amount: sourceAmount,
              destination_account_id: destination,
              destination_currency_id: destinationCurrency,
              destination_amount: same ? sourceAmount : destinationAmount,
              exchange_rate: same ? "1" : rate,
              transfer_date: instantAt(timezone, String(form.get("date"))),
              description: String(form.get("description") || "") || null,
              notes: String(form.get("notes") || "") || null,
            });
            setPreview(true);
            setError(undefined);
          }}
        >
          <Box
            component="fieldset"
            disabled={busy || unknown || preview}
            sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
          >
            <Stack spacing={3}>
              {typeSelect}
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
                  gap: 3,
                }}
              >
                <Stack spacing={2}>
                  <Typography component="h2" variant="h6">
                    Money leaving
                  </Typography>
                  <Select
                    label="Source account"
                    required
                    value={source || ""}
                    onChange={(v) => {
                      const id = Number(v);
                      setSource(id);
                      setSourceCurrency(primary(id));
                    }}
                    options={sources}
                  />
                  <Select
                    label="Source currency"
                    required
                    value={sourceCurrency || ""}
                    onChange={(v) => setSourceCurrency(Number(v))}
                    options={positions(source)}
                  />
                  <TextField
                    name="source_amount"
                    label="Source amount"
                    required
                    inputMode="decimal"
                    value={sourceAmount}
                    onChange={(e) => setSourceAmount(e.target.value)}
                    helperText={
                      sc
                        ? `${sc.code} · ${sc.decimal_places} decimal places`
                        : undefined
                    }
                  />
                </Stack>
                <Stack spacing={2}>
                  <Typography component="h2" variant="h6">
                    Money arriving
                  </Typography>
                  <Select
                    label="Destination account"
                    required
                    value={destination || ""}
                    onChange={(v) => {
                      const id = Number(v);
                      setDestination(id);
                      setDestinationCurrency(primary(id));
                    }}
                    options={available}
                  />
                  <Select
                    label="Destination currency"
                    required
                    value={destinationCurrency || ""}
                    onChange={(v) => setDestinationCurrency(Number(v))}
                    options={positions(destination)}
                  />
                  <TextField
                    name="destination_amount"
                    label="Destination amount"
                    required
                    inputMode="decimal"
                    value={same ? sourceAmount : destinationAmount}
                    onChange={(e) => setDestinationAmount(e.target.value)}
                    slotProps={{ input: { readOnly: same } }}
                    helperText={
                      dc
                        ? `${dc.code} · ${dc.decimal_places} decimal places`
                        : undefined
                    }
                  />
                </Stack>
              </Box>
              {identical ? (
                <Alert severity="warning">
                  Choose another account or another currency. A transfer cannot
                  leave and arrive at the same account-currency pair.
                </Alert>
              ) : null}
              {!same ? (
                <TextField
                  name="exchange_rate"
                  label="Exchange rate"
                  inputMode="decimal"
                  required
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  helperText={`${dc?.code || "Destination"} units per 1 ${sc?.code || "source unit"}. The rate must agree with both amounts.`}
                />
              ) : (
                <Alert severity="info">
                  Same-currency transfers use a 1:1 exchange rate and equal
                  amounts.
                </Alert>
              )}
              <TextField
                type="datetime-local"
                label="Transfer date and time (local)"
                helperText={timezone ? `The time in ${timezone}, your saved time zone.` : undefined}
                name="date"
                required
                defaultValue={wallTime(timezone, initial?.transfer_date)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Description (optional)"
                name="description"
                slotProps={{ htmlInput: { maxLength: 300 } }}
                defaultValue={initial?.description}
              />
              <TextField
                label="Notes (optional)"
                name="notes"
                multiline
                minRows={2}
                defaultValue={initial?.notes}
              />
            </Stack>
          </Box>
          {preview && sc && dc ? (
            <Alert severity="info">
              <Stack spacing={1}>
                <Typography>
                  Leave {accounts.find((a) => a.id === source)?.name}: −
                  {money(sourceAmount, sc.code, sc.decimal_places)}
                </Typography>
                <Typography>
                  Arrive in {accounts.find((a) => a.id === destination)?.name}:
                  +
                  {money(
                    same ? sourceAmount : destinationAmount,
                    dc.code,
                    dc.decimal_places,
                  )}
                </Typography>
                <Typography>
                  Rate: {same ? "1" : rate} {dc.code} per {sc.code}. Both
                  movements save together.
                </Typography>
              </Stack>
            </Alert>
          ) : null}
          <ErrorNotice error={error} />
          <Stack direction="row" spacing={2} sx={{ flexWrap: "wrap" }}>
            {preview ? (
              <>
                {/* The form above is locked during the review, so the focus goes to the next step. */}
                <Button variant="contained" disabled={busy} onClick={save} autoFocus>
                  {busy
                    ? "Saving…"
                    : unknown
                      ? "Retry original transfer"
                      : "Confirm transfer"}
                </Button>
                <Button
                  disabled={busy || unknown}
                  onClick={() => setPreview(false)}
                >
                  Change details
                </Button>
              </>
            ) : (
              <Button
                type="submit"
                variant="contained"
                disabled={busy || identical}
              >
                Review transfer
              </Button>
            )}
            <Button component={Link} href={cancelHref ?? back} disabled={busy || unknown}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Panel>
    </Stack>
  );
}
