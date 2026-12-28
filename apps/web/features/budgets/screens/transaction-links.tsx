"use client";
import { useRef, useState } from "react";
import { Button, Stack, Typography } from "@mui/material";
import { ErrorNotice, Field, Panel, ResourceState, useResource, Validation } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { validAmount } from "../../../lib/finance";
import { budgetApi } from "../api/budget-api";
import type { NewLink } from "../api/models";
import { explain } from "../logic/explain";
import { useBudgetFormat } from "../logic/format";
import { itemNames } from "../logic/item-names";
import { useChange } from "../logic/use-change";
import { useCreate } from "../logic/use-create";
import { amountStyle } from "./figures";

// The name goes with the link, because an item that is paid can leave the list.
type Linking = { item_id: number; item_name: string; link: NewLink };

/** The planned items a transaction pays for. The API calculates what is not linked yet. */
export function TransactionLinks({ transaction }: { transaction: { id: number; type: string; currency_id: number } }) {
  const { id, type, currency_id } = transaction;
  const { currencies } = useFinance();
  const format = useBudgetFormat();
  const view = useResource(async () => {
    const [linked, { current_month }] = await Promise.all([budgetApi.transactionLinks(id), budgetApi.settings()]);
    if (!current_month) return { ...linked, items: [] };
    const { items, unfinished_items } = await budgetApi.month(current_month);
    // A late payment can be for an item of the month before, whose name can be in this month too.
    const late = unfinished_items.map((item) => ({ ...item, name: `${item.name} · ${format.month(item.expected_date.slice(0, 7))}` }));
    const names = itemNames(items, format.day);
    return { ...linked, items: [...items.map((item) => ({ ...item, name: names.get(item.id)! })), ...late] };
  }, [id], ["transactions"], true);
  const [chosen, setChosen] = useState<number | "">("");
  const [typed, setTyped] = useState<string>();
  const [notice, setNotice] = useState<unknown>();
  const heading = useRef<HTMLHeadingElement>(null);
  function finish(error?: unknown) {
    setChosen("");
    setTyped(undefined);
    setNotice(error ? explain(error) : undefined);
    heading.current?.focus();
    view.reload();
  }
  const change = useChange(finish);
  // Each transaction keeps its own request, so an unknown one never blocks another transaction.
  const linking = useCreate<Linking>(`budget:transaction-link:${id}`, ({ item_id, link }, key) => budgetApi.addLink(item_id, link, key), finish);
  if (!view.value) return <Panel><ResourceState error={view.error} reload={view.reload} /></Panel>;

  const { links, unlinked_amount, items } = view.value;
  const currency = currencies.find((c) => c.id === currency_id);
  const show = (amount: string) => format.amount(amount, { currency_id, currency_code: currency?.code ?? "XXX" });
  // Only a shorter list to choose from. The API decides what can be linked.
  const fitting = items.filter((item) => item.type === type && item.currency_id === currency_id && !links.some(({ item_id }) => item_id === item.id));
  const amount = linking.original?.link.amount ?? typed ?? unlinked_amount;
  const busy = change.busy || linking.busy || view.stale;
  const decimals = currency?.decimal_places ?? 2;

  function submit() {
    if (linking.original) return void linking.submit(linking.original);
    const invalid = !validAmount(amount.trim(), decimals);
    setNotice(invalid ? new Error(`Enter an amount above zero with at most ${decimals} decimal places.`) : undefined);
    if (!invalid) void linking.submit({ item_id: Number(chosen), item_name: items.find((item) => item.id === chosen)!.name, link: { transaction_id: id, amount: amount.trim() } });
  }
  return (
    <Panel>
      <Stack component="section" spacing={3} aria-labelledby="transaction-links">
        <Typography component="h2" variant="h6" id="transaction-links" ref={heading} tabIndex={-1} sx={{ outline: "none" }}>Budget</Typography>
        {links.length ? (
          <Stack component="ul" aria-label="Linked planned items" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {links.map((link) => (
              <Stack component="li" key={link.id} direction="row" spacing={2} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                <Typography sx={{ minWidth: 0 }}>{link.item_name} · {format.month(link.month)}{link.item_removed ? " (removed from the plan)" : ""}</Typography>
                <Stack direction="row" sx={{ alignItems: "center", flexShrink: 0 }}>
                  <Typography sx={amountStyle}>{show(link.amount)}</Typography>
                  <Button aria-label={`Unlink ${link.item_name} (${format.month(link.month)})`} disabled={busy} onClick={() => void change.run(() => budgetApi.removeLink(link.id))}>Unlink</Button>
                </Stack>
              </Stack>
            ))}
          </Stack>
        ) : <Typography color="text.secondary">Not linked to a planned item.</Typography>}
        <Typography>{show(unlinked_amount)} not linked</Typography>
        <ErrorNotice error={notice || linking.error} />
        {linking.original || (fitting.length && validAmount(unlinked_amount, decimals)) ? (
          <Validation error={linking.error}>
            <Stack component="form" spacing={3} onSubmit={(event) => { event.preventDefault(); submit(); }}>
              <Stack component="fieldset" disabled={busy || !!linking.original} spacing={3} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
                <Field select label="Planned item" required value={linking.original?.item_id ?? chosen} onChange={(event) => setChosen(Number(event.target.value))}
                  slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
                  <option value="" disabled>Choose an item</option>
                  {linking.original ? <option value={linking.original.item_id}>{linking.original.item_name}</option>
                    : fitting.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Field>
                <Field label="Amount to link" name="amount" required inputMode="decimal" value={amount} onChange={(event) => setTyped(event.target.value)} />
              </Stack>
              <Button type="submit" variant="outlined" disabled={busy} sx={{ alignSelf: "flex-start" }}>
                {linking.busy ? "Saving…" : linking.original ? "Retry original request" : "Link to budget"}
              </Button>
            </Stack>
          </Validation>
        ) : null}
      </Stack>
    </Panel>
  );
}
