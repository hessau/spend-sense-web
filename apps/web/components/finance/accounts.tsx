"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { data, request } from "../../lib/api/browser";
import type {
  AccountResponse,
  TransactionListEnvelope,
} from "../../lib/api/models";
import { firstCashType, money, openingBalanceErrors, validAmount } from "../../lib/finance";
import { TransactionCards } from "./transactions";
import { useFinance } from "./workspace";
import { isCard } from "../../lib/credit-cards/api";
import { OnboardingAccountForm } from "./onboarding-account";
import { CardSetupForm } from "./credit-cards/settings";
import { CardOverviewScreen, CardAccountTile } from "./credit-cards/screens";
import {
  Field as TextField,
  Empty,
  ErrorNotice,
  Panel,
  ResourceState,
  Select,
  useResource,
  OnboardingProgress,
} from "./shared";

export function AccountForm({
  account,
  onboarding = false,
}: {
  account?: AccountResponse;
  onboarding?: boolean;
}) {
  const { currencies, types, refresh, cardsEnabled } = useFinance();
  const router = useRouter();
  // Nothing is chosen for the person: the first currency they tick becomes the primary one.
  const [selected, setSelected] = useState<number[]>([]);
  const [primary, setPrimary] = useState(0);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [typeId, setTypeId] = useState(account?.account_type_id || firstCashType(types));
  const cardType = types.find((t) => t.id === typeId && t.category === "credit");
  if (cardsEnabled && cardType && !account) return <CardSetupForm type={cardType} onBack={() => setTypeId(types.find((t) => t.category !== "credit")?.id || 0)} />;
  return (
    <Stack spacing={3} sx={{ maxWidth: 720 }}>
      <PageHeader
        title={
          account
            ? "Edit account"
            : onboarding
              ? "Create your first account"
              : "Add account"
        }
        description="Keep a separate balance for each currency. Transactional and savings accounts follow the same balance rules."
      />
      <Panel error={error}>
        <Stack
          component="form"
          spacing={3}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setError(undefined);
            const fields = new FormData(e.currentTarget);
            const input = {
              name: String(fields.get("name")).trim(),
              alias: String(fields.get("alias") || "").trim() || null,
              account_type_id: Number(fields.get("account_type_id")),
            };
            const positions = selected.map((id) => ({
              currency_id: id,
              is_primary: id === primary,
              opening_balance: String(fields.get(`opening_${id}`) || "0"),
            }));
            if (
              !account &&
              (!positions.length || !selected.includes(primary))
            ) {
              setError(
                new Error(
                  "Choose at least one currency and one primary currency.",
                ),
              );
              return;
            }
            const wrong = account ? undefined : openingBalanceErrors(positions, currencies);
            if (wrong) {
              setError(wrong);
              return;
            }
            setBusy(true);
            try {
              const saved = await data<AccountResponse>(
                account ? `accounts/${account.id}` : "accounts",
                {
                  method: account ? "PATCH" : "POST",
                  json: account ? input : { ...input, currencies: positions },
                },
              );
              router.push(onboarding ? "/dashboard" : `/accounts/${saved.id}`);
              refresh();
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          <TextField
            label="Account name"
            name="name"
            required
            slotProps={{ htmlInput: { maxLength: 150 } }}
            defaultValue={account?.name}
          />
          <TextField
            label="Alias (optional)"
            name="alias"
            slotProps={{ htmlInput: { maxLength: 50 } }}
            defaultValue={account?.alias}
          />
          <TextField
            select
            name="account_type_id"
            label="Account type"
            required
            value={typeId}
            onChange={(event) => setTypeId(Number(event.target.value))}
            slotProps={{ select: { native: true } }}
          >
            {types
              .filter((t) => ["transactional", "savings"].includes(t.category) || (cardsEnabled && !account && t.category === "credit"))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            {account && !types.some((t) => t.id === account.account_type_id) ? (
              <option value={account.account_type_id}>
                {account.account_type_name} (retired)
              </option>
            ) : null}
          </TextField>
          {!account ? (
            <>
              <Alert severity="info">
                Opening balances create adjustment entries in your history.
                Enter zero, positive, or negative balances. Later corrections
                use balance adjustments.
              </Alert>
              <Box
                component="fieldset"
                sx={{ borderColor: "divider", borderRadius: 2 }}
              >
                <legend>Supported currencies</legend>
                <Stack spacing={2}>
                  {currencies.map((c) => (
                    <Stack key={c.id} spacing={1}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={selected.includes(c.id)}
                            onChange={(_, checked) => {
                              const next = checked
                                ? [...selected, c.id]
                                : selected.filter((id) => id !== c.id);
                              setSelected(next);
                              if (!next.includes(primary))
                                setPrimary(next[0] || 0);
                            }}
                          />
                        }
                        label={`${c.code} — ${c.name}`}
                      />
                      {selected.includes(c.id) ? (
                        <TextField
                          label={`${c.code} opening balance`}
                          name={`opening_${c.id}`}
                          defaultValue="0"
                          inputMode="decimal"
                          required
                          helperText={`${c.decimal_places} decimal places`}
                        />
                      ) : null}
                    </Stack>
                  ))}
                </Stack>
              </Box>
              {/* Without a currency it has no options, and a required field that cannot be filled
                  would stop the form before it can say what is missing. */}
              {selected.length ? (
                <Select
                  label="Primary currency"
                  required
                  value={primary || ""}
                  onChange={(v) => setPrimary(Number(v))}
                  options={currencies
                    .filter((c) => selected.includes(c.id))
                    .map((c) => ({ id: c.id, name: c.code }))}
                />
              ) : null}
            </>
          ) : (
            <Alert severity="info">
              Balances are maintained by transactions. Manage supported
              currencies on the account details screen.
            </Alert>
          )}
          <ErrorNotice error={error} />
          <Stack direction="row" spacing={2}>
            <Button type="submit" disabled={busy} variant="contained">
              {busy ? "Saving…" : "Save account"}
            </Button>
            <Button
              component={Link}
              href={account ? `/accounts/${account.id}` : "/accounts"}
            >
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Panel>
    </Stack>
  );
}
export function AccountsScreen() {
  const params = useSearchParams();
  const { accounts, currencies } = useFinance();
  const [category, setCategory] = useState("");
  const [currency, setCurrency] = useState(params.get("currency_id") || "");
  const [status, setStatus] = useState("");
  const filtered = accounts.filter(
    (a) =>
      (!category || a.category === category) &&
      (!status || a.status === status) &&
      (!currency ||
        a.currencies.some(
          (c) => c.currency_id === Number(currency) && c.status === "active",
        )),
  );
  return (
    <Stack spacing={3}>
      <PageHeader
        title="Accounts"
        description="Every account, with every currency kept in view."
        actions={
          <Button component={Link} href="/accounts/new" variant="contained">
            Add account
          </Button>
        }
      />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <Select
          label="Account category"
          value={category}
          onChange={setCategory}
          options={[
            { id: "transactional", name: "Transactional" },
            { id: "savings", name: "Savings" },
            { id: "credit", name: "Credit cards" },
          ]}
        />
        <Select
          label="Currency"
          value={currency}
          onChange={setCurrency}
          options={currencies.map((c) => ({ id: c.id, name: c.code }))}
        />
        <Select
          label="Status"
          value={status}
          onChange={setStatus}
          options={["active", "inactive", "closed"].map((s) => ({
            id: s,
            name: s[0]!.toUpperCase() + s.slice(1),
          }))}
        />
      </Stack>
      {!filtered.length ? (
        <Empty>
          No accounts match. Add your first account or change the filters.
        </Empty>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
            gap: 3,
          }}
        >
          {filtered.map((a) => (
            <Panel key={a.id}>
              <Stack spacing={2}>
                <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography variant="h6">
                    <Link href={`/accounts/${a.id}`}>{a.name}</Link>
                  </Typography>
                  <Chip label={a.status} size="small" />
                </Stack>
                <Typography color="text.secondary">
                  {a.alias ? `${a.alias} · ` : ""}
                  {a.account_type_name} · {a.category}
                </Typography>
                {isCard(a) ? <CardAccountTile account={a} /> : a.currencies.map((c) => (
                  <Stack
                    key={c.currency_id}
                    direction="row"
                    spacing={2}
                    sx={{ justifyContent: "space-between" }}
                  >
                    <Typography>
                      {c.code}
                      {c.is_primary ? " · Primary" : ""}
                      {c.status !== "active" ? " · Inactive" : ""}
                    </Typography>
                    <Typography sx={{ fontWeight: 700 }}>
                      {money(c.balance, c.code, c.decimal_places)}
                    </Typography>
                  </Stack>
                ))}
                <Button
                  component={Link}
                  href={`/transactions?account_id=${a.id}`}
                >
                  View transactions
                </Button>
              </Stack>
            </Panel>
          ))}
        </Box>
      )}
    </Stack>
  );
}
export function AccountDetail({
  id,
  edit = false,
}: {
  id: string;
  edit?: boolean;
}) {
  const result = useResource(
    () => data<AccountResponse>(`accounts/${id}`),
    [id],
    ["accounts"],
  );
  const { currencies, refresh } = useFinance();
  const [action, setAction] = useState<{
    path: string;
    title: string;
    json?: unknown;
  }>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [add, setAdd] = useState("");
  const [opening, setOpening] = useState("0");
  if (!result.value)
    return <ResourceState error={result.error} reload={result.reload} />;
  const a = result.value;
  if (isCard(a)) return <CardOverviewScreen account={a} edit={edit} />;
  if (edit && a.status !== "closed") return <AccountForm account={a} />;
  const closed = a.status === "closed";
  const activeCount = a.currencies.filter((c) => c.status === "active").length;
  return (
    <Stack spacing={3}>
      <PageHeader
        title={a.name}
        description={[a.alias, a.account_type_name, a.account_type_name.toLowerCase() === a.category ? undefined : a.category, a.status].filter(Boolean).join(" · ")}
        actions={
          <>
            {!closed ? (
              <Button component={Link} href={`/accounts/${id}/edit`}>
                Edit account
              </Button>
            ) : null}
            {a.status === "active" ? (
              <>
                <Button
                  component={Link}
                  href={`/transactions/new?account_id=${id}`}
                  variant="contained"
                >
                  Add transaction
                </Button>
                <Button
                  component={Link}
                  href={`/transfers/new?account_id=${id}`}
                >
                  Transfer
                </Button>
              </>
            ) : null}
          </>
        }
      />
      {closed ? (
        <Alert severity="info">
          This account is closed. Historical balances and transactions remain
          available.
        </Alert>
      ) : null}
      <ErrorNotice error={error} />
      <Panel>
        <Stack spacing={3}>
          <Typography component="h2" variant="h6">
            Currency balances
          </Typography>
          {a.currencies.map((c) => (
            <Stack key={c.currency_id} spacing={1}>
              <Typography sx={{ fontWeight: 700 }}>
                {money(c.balance, c.code, c.decimal_places)} ·{" "}
                {c.is_primary ? "Primary · " : ""}
                {c.status}
              </Typography>
              {!closed ? (
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                  {c.status === "active" ? (
                    <>
                      {!c.is_primary ? (
                        <Button
                          onClick={() =>
                            setAction({
                              path: `currencies/${c.currency_id}/make-primary`,
                              title: `Make ${c.code} primary?`,
                            })
                          }
                        >
                          Make primary
                        </Button>
                      ) : null}
                      <Button
                        disabled={
                          c.is_primary ||
                          activeCount <= 1 ||
                          !/^[-+]?0*(\.0*)?$/.test(c.balance)
                        }
                        onClick={() =>
                          setAction({
                            path: `currencies/${c.currency_id}/deactivate`,
                            title: `Deactivate ${c.code}? History will remain available.`,
                          })
                        }
                      >
                        Deactivate currency
                      </Button>
                    </>
                  ) : (
                    <Button
                      onClick={() =>
                        setAction({
                          path: `currencies/${c.currency_id}`,
                          title: `Reactivate ${c.code}?`,
                          json: { status: "active" },
                        })
                      }
                    >
                      Reactivate currency
                    </Button>
                  )}
                </Stack>
              ) : null}
            </Stack>
          ))}
          {!closed ? (
            <>
              <Typography variant="body2" color="text.secondary">
                To deactivate a currency, it must have zero balance, another
                active currency must remain, and it must no longer be primary.
              </Typography>
              <Stack
                component="form"
                spacing={2}
                onSubmit={(e) => {
                  e.preventDefault();
                  const c = currencies.find((c) => c.id === Number(add));
                  if (!c || !validAmount(opening, c.decimal_places, false)) {
                    setError(
                      new Error(
                        "Choose a currency and a valid opening balance.",
                      ),
                    );
                    return;
                  }
                  setAction({
                    path: "currencies",
                    title: `Add ${c.code} with an opening balance of ${opening}?`,
                    json: { currency_id: c.id, opening_balance: opening },
                  });
                }}
              >
                <Select
                  label="Add currency"
                  required
                  value={add}
                  onChange={setAdd}
                  options={currencies
                    .filter(
                      (c) => !a.currencies.some((p) => p.currency_id === c.id),
                    )
                    .map((c) => ({ id: c.id, name: c.code }))}
                />
                <TextField
                  label="Opening balance"
                  required
                  value={opening}
                  onChange={(e) => setOpening(e.target.value)}
                  inputMode="decimal"
                />
                <Button type="submit" disabled={!add}>
                  Add currency
                </Button>
              </Stack>
            </>
          ) : null}
        </Stack>
      </Panel>
      <Panel>
        <Stack spacing={2}>
          <Typography component="h2" variant="h6">
            Account history
          </Typography>
          <AccountHistory id={id} />
          <Button component={Link} href={`/transactions?account_id=${a.id}`}>
            View all account transactions
          </Button>
        </Stack>
      </Panel>
      {!closed ? (
        <Stack direction="row" spacing={2}>
          <Button
            onClick={() =>
              setAction({
                path: a.status === "active" ? "deactivate" : "reactivate",
                title:
                  a.status === "active"
                    ? "Deactivate account? New transactions will stop; history remains available."
                    : "Reactivate account?",
              })
            }
          >
            {a.status === "active"
              ? "Deactivate account"
              : "Reactivate account"}
          </Button>
          <Button
            color="error"
            onClick={() =>
              setAction({
                path: "close",
                title:
                  "Close account permanently? You cannot reopen it. Historical records remain available.",
              })
            }
          >
            Close account
          </Button>
        </Stack>
      ) : null}
      <Dialog
        open={!!action}
        onClose={() => {
          if (!busy) setAction(undefined);
        }}
        aria-labelledby="account-action-title"
      >
        <DialogTitle id="account-action-title">{action?.title}</DialogTitle>
        <DialogContent>
          <ErrorNotice error={error} />
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setAction(undefined)}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (!action || busy) return;
              setBusy(true);
              setError(undefined);
              try {
                await data(`accounts/${id}/${action.path}`, {
                  method: action.path.match(/^currencies\/\d+$/)
                    ? "PATCH"
                    : "POST",
                  json: action.json,
                });
                setAction(undefined);
                result.reload();
                refresh();
              } catch (err) {
                setError(err);
              } finally {
                setBusy(false);
              }
            }}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
export function OnboardingScreen() {
  const { accounts } = useFinance();
  return accounts.length ? (
    <Stack spacing={3} sx={{ width: "100%", maxWidth: 720, mx: "auto" }}>
      <OnboardingProgress step={2} />
      <PageHeader
        title="You’re ready to start"
        description="Your profile and first account are set up."
      />
      <Button component={Link} href="/dashboard" variant="contained">
        Open dashboard
      </Button>
    </Stack>
  ) : (
    <Stack spacing={3} sx={{ width: "100%", maxWidth: 720, mx: "auto" }}>
      <OnboardingProgress step={1} />
      <Button component={Link} href="/settings">
        Review completed profile
      </Button>
      <OnboardingAccountForm />
    </Stack>
  );
}

function AccountHistory({ id }: { id: string }) {
  const result = useResource(
    () =>
      request<TransactionListEnvelope>(
        `transactions?account_id=${id}&limit=5&sort=date_desc`,
      ),
    [id],
    ["transactions"],
  );
  if (!result.value)
    return <ResourceState error={result.error} reload={result.reload} />;
  return result.value.data.length ? (
    <TransactionCards rows={result.value.data} returnTo={`/accounts/${id}`} />
  ) : (
    <Empty>No transactions in this account yet.</Empty>
  );
}
