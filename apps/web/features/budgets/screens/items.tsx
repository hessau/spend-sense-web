import { useRef, useState } from "react";
import NextLink from "next/link";
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import { Panel } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { recordHref } from "../../../lib/planned-item";
import { budgetApi } from "../api/budget-api";
import type { BudgetItem, ItemFields, ItemLink, ItemType, MonthBudget, NewLink } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { keepCurrency } from "../logic/last-currency";
import { itemNames } from "../logic/item-names";
import type { useChange } from "../logic/use-change";
import { useCreate } from "../logic/use-create";
import { amountStyle } from "./figures";
import { ItemDialog } from "./item-dialog";
import { ItemPayments, ItemStatusChip } from "./item-payments";
import { LinkDialog, RetryLink } from "./link-dialog";
import { Unfinished } from "./unfinished";

const lists = [
  { type: "income", title: "Income", add: "Add income", empty: "No income planned yet." },
  { type: "expense", title: "Expenses", add: "Add expense", empty: "No expenses planned yet. Card payments are listed below." },
] as const;

export function Items({ budget, stale, change, finish }: {
  budget: MonthBudget;
  stale: boolean;
  change: ReturnType<typeof useChange>;
  finish: (error?: unknown, news?: string) => void;
}) {
  const { categories, userId } = useFinance();
  const format = useBudgetFormat();
  const [asked, setAsked] = useState<ItemType>();
  // The month goes with the item, so that a lost answer can still be found out after the month ends.
  type Addition = { month: string; item: ItemFields };
  const sent = useRef<Addition>(undefined);
  const adding = useCreate<Addition>("budget:item", (addition, key) => {
    sent.current = addition;
    return budgetApi.addItem(addition.month, addition.item, key);
  }, (error) => {
    setAsked(undefined);
    // It is not in the list that is shown, so say where it went.
    const late = !error && sent.current && sent.current.month !== budget.month ? sent.current : undefined;
    finish(error, late && `“${late.item.name}” was saved in ${format.month(late.month)}, which has ended.`);
  });
  // An addition whose outcome is still unknown opens by itself, so that it can be retried.
  const add = asked ?? adding.original?.item.type;
  // The item goes with the link, so that a lost answer can be named when the page is loaded again.
  type Linking = { item: Pick<BudgetItem, "id" | "name" | "currency_id" | "currency_code">; link: NewLink };
  const [linked, setLinked] = useState<BudgetItem>();
  const linking = useCreate<Linking>("budget:link", ({ item, link }, key) => budgetApi.addLink(item.id, link, key), (error) => {
    setLinked(undefined);
    finish(error);
  });
  const unsure = linking.original;
  const [edit, setEdit] = useState<BudgetItem>();
  const [problem, setProblem] = useState<unknown>();
  const [remove, setRemove] = useState<BudgetItem>();
  const [confirming, setConfirming] = useState(false);
  const removedFrom = useRef<HTMLElement | null>(null);
  const headings = useRef<Partial<Record<ItemType, HTMLElement | null>>>({});
  const disabled = stale || change.busy;
  const names = itemNames(budget.items, format.day);
  const nameOf = (item: BudgetItem) => names.get(item.id) ?? item.name;
  // Unlike `disabled`, this keeps the focus on the button while the current values load.
  const action = (run: () => void) => ({
    "aria-disabled": disabled, onClick: () => { if (!disabled) run(); },
    sx: { "&[aria-disabled=true]": { opacity: 0.4, cursor: "default" } },
  });

  function openLink(item: BudgetItem) {
    linking.clear();
    setLinked(item);
  }
  async function saveEdit(item: BudgetItem, fields: ItemFields) {
    setProblem(undefined);
    const result = await change.run(() => budgetApi.changeItem(item, fields), setProblem);
    if (result !== "invalid") setEdit(undefined);
  }
  async function carryOver(item: BudgetItem) {
    const result = await change.run(() => budgetApi.carryOver(item));
    // The button goes away with the item, which is now in this list.
    if (result === "saved") headings.current[item.type]?.focus();
  }
  async function unlink(item: BudgetItem, link: ItemLink) {
    const result = await change.run(() => budgetApi.removeLink(link.id));
    // The button goes away with the link.
    if (result === "saved") headings.current[item.type]?.focus();
  }
  async function confirmRemoval(item: BudgetItem) {
    const result = await change.run(() => budgetApi.removeItem(item));
    // The button that opened the question goes away with the item.
    if (result === "saved") removedFrom.current = headings.current[item.type] ?? null;
    setConfirming(false);
  }

  return (
    <>
      {lists.map(({ type, title, add: addLabel, empty }) => {
        const items = budget.items.filter((item) => item.type === type);
        return (
          <Panel key={type}>
            <Stack component="section" spacing={3} aria-labelledby={`budget-${type}`}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between", alignItems: "center" }}>
                <Typography component="h2" variant="h6" id={`budget-${type}`} tabIndex={-1} sx={{ outline: "none" }}
                  ref={(node: HTMLElement | null) => { headings.current[type] = node; }}>{title}</Typography>
                <Button variant="outlined" {...action(() => { adding.clear(); setAsked(type); })}>{addLabel}</Button>
              </Stack>
              {items.length ? null : <Typography color="text.secondary">{empty}</Typography>}
              {items.map((item) => (
                <Box key={item.id}>
                  <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                    <Typography component="h3" sx={{ fontWeight: 700, minWidth: 0 }}>{item.name}</Typography>
                    <Typography sx={{ ...amountStyle, fontWeight: 600 }}>{format.amount(item.amount, item)}</Typography>
                  </Stack>
                  <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Typography variant="body2" color="text.secondary">
                      {categories.find(({ id }) => id === item.category_id)?.name ?? `Category ${item.category_id}`} · {format.day(item.expected_date)}
                    </Typography>
                    <ItemStatusChip item={item} />
                    {item.repeats ? <Chip size="small" variant="outlined" label="Repeats" /> : null}
                    {item.included ? null : <Chip size="small" label="Excluded" />}
                  </Stack>
                  <ItemPayments item={{ ...item, name: nameOf(item) }} action={action} onRemove={(link) => void unlink(item, link)} />
                  <Stack direction="row" sx={{ ml: -2, flexWrap: "wrap", columnGap: 2 }}>
                    <Button component={NextLink} aria-label={`Record ${item.type === "income" ? "income" : "payment"} for ${nameOf(item)}`}
                      href={recordHref({ ...item, amount: item.status === "paid" ? "" : item.unpaid_amount })}>
                      Record {item.type === "income" ? "income" : "payment"}
                    </Button>
                    <Button aria-label={`Link a transaction to ${nameOf(item)}`} {...action(() => openLink({ ...item, name: nameOf(item) }))}>Link transaction</Button>
                    <Button aria-label={`Edit ${nameOf(item)}`} {...action(() => { setProblem(undefined); setEdit(item); })}>Edit</Button>
                    <Button aria-label={`${item.included ? "Exclude" : "Include"} ${nameOf(item)}`}
                      {...action(() => void change.run(() => budgetApi.changeItem(item, { included: !item.included })))}>
                      {item.included ? "Exclude" : "Include"}
                    </Button>
                    <Button color="error" aria-label={`Remove ${nameOf(item)}`}
                      {...action(() => { setRemove(item); setConfirming(true); })}>Remove</Button>
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Panel>
        );
      })}
      <Unfinished items={budget.unfinished_items} action={action} onLink={openLink}
        onCarry={(item) => void carryOver(item)} onUnlink={(item, link) => void unlink(item, link)} />
      {add ? <ItemDialog budget={budget} month={adding.original?.month} title={lists.find(({ type }) => type === add)!.add} type={add} values={adding.original?.item}
        busy={adding.busy} locked={!!adding.original} error={adding.error}
        onSubmit={(item) => { setAsked(add); keepCurrency(userId, item.currency_id); void adding.submit({ month: budget.month, item }); }} onClose={() => setAsked(undefined)} /> : null}
      {unsure ? <RetryLink name={unsure.item.name} amount={format.amount(unsure.link.amount, unsure.item)} busy={linking.busy} error={linking.error}
        onRetry={() => { setLinked([...budget.items, ...budget.unfinished_items].find(({ id }) => id === unsure.item.id)); void linking.submit(unsure); }} />
        : linked ? <LinkDialog key={linked.id} item={linked} busy={linking.busy} error={linking.error} onClose={() => setLinked(undefined)}
          onSubmit={(link) => void linking.submit({ link,
            item: { id: linked.id, name: linked.name, currency_id: linked.currency_id, currency_code: linked.currency_code } })} /> : null}
      {edit ? <ItemDialog budget={budget} title={`Edit ${nameOf(edit)}`} type={edit.type} values={edit}
        busy={change.busy} error={problem}
        onSubmit={(fields) => void saveEdit(edit, fields)} onClose={() => setEdit(undefined)} /> : null}
      <Dialog open={confirming} onClose={() => { if (!change.busy) setConfirming(false); }} aria-labelledby="remove-item"
        slotProps={{ transition: { onExited: () => { removedFrom.current?.focus(); removedFrom.current = null; } } }}>
        <DialogTitle id="remove-item">Remove “{remove && nameOf(remove)}”?</DialogTitle>
        <DialogContent>
          <Typography>It leaves this month’s plan and figures. No transaction or balance changes.</Typography>
          {remove?.repeats ? <Typography sx={{ mt: 2 }}>It also stops repeating: later months will not get a copy. To skip only this month, exclude it instead.</Typography> : null}
          {remove?.links.length ? <Typography sx={{ mt: 2 }}>Its transactions stay linked to it. To use them for another item, unlink them first.</Typography> : null}
        </DialogContent>
        <DialogActions>
          <Button disabled={change.busy} onClick={() => setConfirming(false)}>Keep it</Button>
          <Button color="error" disabled={disabled} onClick={() => remove && void confirmRemoval(remove)}>Remove</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
