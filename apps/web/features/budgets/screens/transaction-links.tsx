"use client";
import { useRef, useState } from "react";
import { Button, Stack, Typography } from "@mui/material";
import { ErrorNotice, Field, Panel, ResourceState, useResource, Validation } from "../../../components/finance/shared";
import { FinalPayment } from "../../../components/finance/final-payment";
import { useFinance } from "../../../components/finance/workspace";
import { isZero, validAmount } from "../../../lib/finance";
import { budgetApi } from "../api/budget-api";
import type { NewLink } from "../api/models";
import { explain } from "../logic/explain";
import { useBudgetFormat } from "../logic/format";
import { itemNames } from "../logic/item-names";
import { useChange } from "../logic/use-change";
import { useCreate } from "../logic/use-create";
import { amountStyle } from "./figures";
import { Question, type Asked } from "./question";

// The name goes with the link, because an item that is paid can leave the list.
type Linking = { item_id: number; item_name: string; link: NewLink };

/** The planned items a transaction pays for. The API calculates what is not linked yet, and which items fit. */
export function TransactionLinks({ transaction: { id, type, currency_id } }: { transaction: { id: number; type: string; currency_id: number } }) {
  const { currencies } = useFinance();
  const format = useBudgetFormat();
  const view = useResource(() => budgetApi.transactionLinks(id), [id], ["transactions"], true);
  const [chosen, setChosen] = useState<number | "">("");
  const [typed, setTyped] = useState<string>();
  const [final, setFinal] = useState(false);
  const [notice, setNotice] = useState<unknown>();
  const [question, setQuestion] = useState<Asked>();
  const heading = useRef<HTMLHeadingElement>(null);
  function finish(error?: unknown) {
    setChosen("");
    setTyped(undefined);
    setFinal(false);
    setNotice(error ? explain(error) : undefined);
    heading.current?.focus();
    view.reload();
  }
  const change = useChange(finish);
  // Each transaction keeps its own request, so an unknown one never blocks another transaction.
  const linking = useCreate<Linking>(`budget:transaction-link:${id}`, ({ item_id, link }, key) => budgetApi.addLink(item_id, link, key), finish);
  if (!view.value) return <Panel><ResourceState error={view.error} reload={view.reload} /></Panel>;

  const { links, unlinked_amount, linkable_items } = view.value;
  // A late payment can be for an item of the month before, and this month can have one of the same name.
  const items = linkable_items.map((item) => ({ ...item, name: `${item.name} · ${format.month(item.month)}` }));
  const names = itemNames(items, format.day);
  const currency = currencies.find((c) => c.id === currency_id);
  const show = (amount: string) => format.amount(amount, { currency_id, currency_code: currency?.code ?? "XXX" });
  const amount = linking.original?.link.amount ?? typed ?? unlinked_amount;
  const busy = change.busy || linking.busy || view.stale;
  const decimals = currency?.decimal_places ?? 2;

  function submit() {
    if (linking.original) return void linking.submit(linking.original);
    const invalid = !validAmount(amount.trim(), decimals);
    setNotice(invalid ? new Error(`Enter an amount above zero with at most ${decimals} decimal places.`) : undefined);
    if (!invalid) void linking.submit({ item_id: Number(chosen), item_name: names.get(Number(chosen))!, link: { transaction_id: id, amount: amount.trim(), ...(final ? { final_payment: true } : {}) } });
  }
  const askUnlink = (link: (typeof links)[number]) => setQuestion({
    title: `Unlink “${link.item_name} · ${format.month(link.month)}”?`, action: "Unlink",
    text: <Typography>{show(link.amount)} will no longer count for this item. The transaction stays.</Typography>,
    run: async () => await change.run(() => budgetApi.removeLink(link.id)) === "saved" ? heading.current : null,
  });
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
                  <Button aria-label={`Unlink ${link.item_name} (${format.month(link.month)}, ${show(link.amount)})`} disabled={busy} onClick={() => askUnlink(link)}>Unlink</Button>
                </Stack>
              </Stack>
            ))}
          </Stack>
        ) : <Typography color="text.secondary">Not linked to a planned item.</Typography>}
        <Typography>{show(unlinked_amount)} not linked</Typography>
        {/* A transaction and an item have one link, so the rest cannot be added to the same item. */}
        {links.length && !items.length && !linking.original && !isZero(unlinked_amount) ? (
          <Typography color="text.secondary">No other planned item fits the rest. To count more of it for an item above, unlink it and link it again with the new amount.</Typography>
        ) : null}
        <ErrorNotice error={notice || linking.error} />
        {view.error ? <ResourceState error={view.error} reload={view.reload} /> : null}
        {linking.original || items.length ? (
          <Validation error={linking.error}>
            <Stack component="form" spacing={3} onSubmit={(event) => { event.preventDefault(); submit(); }}>
              <Stack component="fieldset" disabled={busy || !!linking.original} spacing={3} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
                <Field select label="Planned item" required value={linking.original?.item_id ?? chosen} onChange={(event) => setChosen(Number(event.target.value))}
                  slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
                  <option value="" disabled>Choose an item</option>
                  {linking.original ? <option value={linking.original.item_id}>{linking.original.item_name}</option>
                    : items.map((item) => <option key={item.id} value={item.id}>{names.get(item.id)}</option>)}
                </Field>
                <Field label="Amount to link" name="amount" required inputMode="decimal" value={amount} onChange={(event) => setTyped(event.target.value)} />
                <FinalPayment income={type === "income"} checked={linking.original ? !!linking.original.link.final_payment : final} onChange={setFinal} />
              </Stack>
              <Button type="submit" variant="outlined" disabled={busy} sx={{ alignSelf: "flex-start" }}>
                {linking.busy ? "Saving…" : linking.original ? "Retry original request" : "Link to budget"}
              </Button>
            </Stack>
          </Validation>
        ) : null}
        <Question asked={question} busy={busy} onClose={() => setQuestion(undefined)} />
      </Stack>
    </Panel>
  );
}
