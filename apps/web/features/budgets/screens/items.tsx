import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import NextLink from "next/link";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { Panel } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { recordHref } from "../../../lib/planned-item";
import { budgetApi } from "../api/budget-api";
import type { BudgetItem, ItemFields, ItemLink, ItemType, MonthBudget, NewLink, TemplateFields } from "../api/models";
import { askedExpense, forgetAskedExpense } from "../logic/asked-expense";
import { carryOver } from "../logic/carry-over";
import { rhythms, useBudgetFormat } from "../logic/format";
import { itemNames } from "../logic/item-names";
import { keepCurrency } from "../logic/last-currency";
import type { useChange } from "../logic/use-change";
import { useCreate } from "../logic/use-create";
import { amountStyle } from "./figures";
import { ItemDialog } from "./item-dialog";
import { ItemPayments, ItemStatusChip } from "./item-payments";
import { LinkDialog, RetryLink } from "./link-dialog";
import { Question, type Asked } from "./question";
import { Unfinished } from "./unfinished";

const lists = [
  { type: "income", title: "Income", add: "Add income", empty: "No income planned yet." },
  { type: "expense", title: "Expenses", add: "Add expense", empty: "No expenses planned yet." },
] as const;

export function Items({ budget, stale, change, finish }: {
  budget: MonthBudget;
  stale: boolean;
  change: ReturnType<typeof useChange>;
  finish: (error?: unknown, news?: string) => void;
}) {
  const { categories, userId } = useFinance();
  const format = useBudgetFormat();
  // A purchase the person decided on opens the form by itself.
  const [wanted, setWanted] = useState(askedExpense);
  const [asked, setAsked] = useState<ItemType | undefined>(wanted && "expense");
  function closeAdd() {
    // No button opened it, so there is none to go back to.
    const byItself = !!wanted;
    flushSync(() => {
      setAsked(undefined);
      setWanted(undefined);
    });
    if (byItself) headings.current.expense?.focus();
    forgetAskedExpense();
  }
  // The month goes with the item, so that a lost answer can still be found out after the month ends.
  type Addition = { month: string } & ({ item: ItemFields; template?: undefined } | { item?: undefined; template: TemplateFields });
  const sent = useRef<Addition>(undefined);
  const adding = useCreate<Addition>("budget:item", (addition, key) => {
    sent.current = addition;
    const { month, item, template } = addition;
    return item ? budgetApi.addItem(month, item, key) : budgetApi.addTemplate(template, key, month);
  }, (error) => {
    closeAdd();
    // When it is not in the list that is shown, say where it went.
    const { month, item, template } = sent.current!;
    const name = (item ?? template).name;
    const other = template?.month && template.month !== Number(month.slice(5)) ? template.month : undefined;
    finish(error, error ? undefined
      : other ? `“${name}” was saved. It comes every year in ${format.monthName(other)}.`
      : month !== budget.month ? `“${name}” was saved in ${format.month(month)}, which has ended.` : undefined);
  });
  const added = adding.original?.item ?? adding.original?.template;
  // A currency is not a guess when there is only one.
  const currency = budget.figures.length === 1 ? budget.figures[0]!.currency_id : undefined;
  // An addition whose outcome is still unknown opens by itself, so that it can be retried.
  const add = added?.type ?? asked;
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
  const [question, setQuestion] = useState<Asked>();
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
  async function carry(items: BudgetItem[]) {
    const result = await change.run(() => carryOver(budget.month, items));
    // The button can go away with the items, which are now in the lists above.
    if (result === "saved") headings.current[items[0]!.type]?.focus();
  }
  async function saveEdit(item: BudgetItem, fields: Partial<ItemFields>, fromNowOn: boolean) {
    setProblem(undefined);
    const result = await change.run(() => budgetApi.changeItem(item, fields, fromNowOn), setProblem);
    if (result !== "invalid") setEdit(undefined);
  }
  const askUnlink = (item: BudgetItem, link: ItemLink) => setQuestion({
    title: `Unlink “${link.description}” from “${item.name}”?`, action: "Unlink",
    text: <Typography>{format.amount(link.amount, item)} will no longer count for this item. The transaction stays.</Typography>,
    run: async () => await change.run(() => budgetApi.removeLink(link.id)) === "saved" ? headings.current[item.type] : null,
  });
  const removal = async (item: BudgetItem, fromNowOn: boolean) =>
    await change.run(() => budgetApi.removeItem(item, fromNowOn)) === "saved" ? headings.current[item.type] : null;
  const askRemove = (item: BudgetItem) => setQuestion({
    title: `Remove “${nameOf(item)}”?`, action: item.repeats ? "Only this month" : "Remove",
    text: (
      <>
        <Typography>It leaves this month’s plan and figures. No transaction or balance changes.</Typography>
        {item.repeats ? <Typography sx={{ mt: 2 }}>It repeats, so choose whether later months should still get it.</Typography> : null}
        {item.links.length ? <Typography sx={{ mt: 2 }}>Its transactions stay linked to it. To use them for another item, unlink them first.</Typography> : null}
      </>
    ),
    run: () => removal(item, false),
    other: item.repeats ? { action: "From now on", run: () => removal(item, true) } : undefined,
  });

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
              {items.length ? null : <Typography color="text.secondary">{empty}{type === "expense" && budget.cards.length ? " Card payments are listed below." : ""}</Typography>}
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
                    {item.repeats ? <Chip size="small" variant="outlined" label={rhythms[item.repeats.every]} /> : null}
                    {item.included ? null : <Chip size="small" label="Excluded" />}
                  </Stack>
                  <ItemPayments item={{ ...item, name: nameOf(item) }} action={action} onRemove={(link) => askUnlink({ ...item, name: nameOf(item) }, link)} />
                  <Stack direction="row" sx={{ ml: -2, flexWrap: "wrap", columnGap: 2 }}>
                    <Button component={NextLink} aria-label={`Record ${item.type === "income" ? "income" : "payment"} for ${nameOf(item)}`}
                      href={recordHref({ ...item, amount: item.status === "paid" ? "" : item.unpaid_amount }, budget.accounts)}>
                      Record {item.type === "income" ? "income" : "payment"}
                    </Button>
                    <Button aria-label={`Link a transaction to ${nameOf(item)}`} {...action(() => openLink({ ...item, name: nameOf(item) }))}>Link transaction</Button>
                    <Button aria-label={`Edit ${nameOf(item)}`} {...action(() => { setProblem(undefined); setEdit(item); })}>Edit</Button>
                    <Button aria-label={`${item.included ? "Exclude" : "Include"} ${nameOf(item)}`}
                      {...action(() => void change.run(() => budgetApi.changeItem(item, { included: !item.included })))}>
                      {item.included ? "Exclude" : "Include"}
                    </Button>
                    <Button color="error" aria-label={`Remove ${nameOf(item)}`}
                      {...action(() => askRemove(item))}>Remove</Button>
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Panel>
        );
      })}
      <Unfinished items={budget.unfinished_items} accounts={budget.accounts} action={action} onLink={openLink} onCarry={(items) => void carry(items)} onUnlink={askUnlink} />
      {add ? <ItemDialog kind="new" month={adding.original?.month ?? budget.month} title={lists.find(({ type }) => type === add)!.add} type={add}
        values={added ? { ...added, schedule: adding.original?.template } : wanted} currency={currency}
        busy={adding.busy} locked={!!adding.original} error={adding.error} onClose={closeAdd}
        onSubmit={(fields, { date, schedule }) => {
          setAsked(add);
          keepCurrency(userId, fields.currency_id);
          void adding.submit({ month: budget.month, ...(schedule ? { template: { ...fields, ...schedule } } : { item: { ...fields, expected_date: date, included: true } }) });
        }} /> : null}
      {unsure ? <RetryLink name={unsure.item.name} amount={format.amount(unsure.link.amount, unsure.item)} busy={linking.busy} error={linking.error}
        onRetry={() => { setLinked([...budget.items, ...budget.unfinished_items].find(({ id }) => id === unsure.item.id)); void linking.submit(unsure); }} />
        : linked ? <LinkDialog key={linked.id} item={linked} busy={linking.busy} error={linking.error} onClose={() => setLinked(undefined)}
          onSubmit={(link) => void linking.submit({ link,
            item: { id: linked.id, name: linked.name, currency_id: linked.currency_id, currency_code: linked.currency_code } })} /> : null}
      {edit ? <ItemDialog kind={edit.repeats ? "repeating" : "once"} month={budget.month} title={`Edit ${nameOf(edit)}`} type={edit.type} values={edit}
        busy={change.busy} error={problem} onClose={() => setEdit(undefined)}
        onSubmit={(fields, { date }, fromNowOn) => void saveEdit(edit, { ...fields, expected_date: date, included: edit.included }, fromNowOn)} /> : null}
      <Question asked={question} busy={change.busy} disabled={disabled} onClose={() => setQuestion(undefined)} />
    </>
  );
}
