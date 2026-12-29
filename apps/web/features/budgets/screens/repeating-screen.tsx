"use client";
import { useRef, useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { Empty, ErrorNotice, Panel, useResource } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import { budgetApi } from "../api/budget-api";
import type { Template, TemplateFields } from "../api/models";
import { explain } from "../logic/explain";
import { useBudgetFormat } from "../logic/format";
import { keepCurrency } from "../logic/last-currency";
import { useChange } from "../logic/use-change";
import { useCreate } from "../logic/use-create";
import { amountStyle } from "./figures";
import { ItemDialog } from "./item-dialog";
import { OtherPage } from "./other-page";
import { Question, type Asked } from "./question";

/** The current month only when it is started: until then, the next one to start is that one. */
async function load() {
  const [templates, { current_month }] = await Promise.all([budgetApi.templates(), budgetApi.settings()]);
  const month = current_month ? await budgetApi.month(current_month) : undefined;
  return { templates, month: month?.saved ? month.month : undefined };
}

/** What each new month gets. Only something new can also enter the current month. */
export function RepeatingScreen() {
  const repeating = useResource(load, [], [], true);
  return (
    <OtherPage title="Repeating items" error={repeating.error} reload={repeating.reload}
      description="What each new month starts with. Changes here count from the next month you start: what is already planned stays as it is.">
      {repeating.value ? <Templates {...repeating.value} stale={repeating.stale} reload={repeating.reload} /> : null}
    </OtherPage>
  );
}

function Templates({ templates, month, stale, reload }: { templates: Template[]; month?: string; stale: boolean; reload: () => void }) {
  const { currencies, categories, userId } = useFinance();
  const format = useBudgetFormat();
  const [notice, setNotice] = useState<unknown>();
  const [asked, setAsked] = useState(false);
  const [edit, setEdit] = useState<Template>();
  const [problem, setProblem] = useState<unknown>();
  const [question, setQuestion] = useState<Asked>();
  const heading = useRef<HTMLHeadingElement>(null);
  const [news, setNews] = useState<string>();
  function finish(error?: unknown, news?: string) {
    setNews(news);
    setNotice(error ? explain(error) : undefined);
    reload();
  }
  const change = useChange(finish);
  // Kept with the template, so that a lost answer is retried exactly as it was sent.
  type Addition = { template: TemplateFields; month?: string };
  const sent = useRef<Addition>(undefined);
  const adding = useCreate<Addition>("budget:template", (addition, key) => {
    sent.current = addition;
    return budgetApi.addTemplate(addition.template, key, addition.month);
  }, (error) => {
    setAsked(false);
    const { template, month: added } = sent.current!;
    finish(error, !error && added ? `“${template.name}” repeats from now on, and is also in ${format.month(added)}.` : undefined);
  });
  const original = adding.original?.template;
  const disabled = stale || change.busy;
  // Unlike `disabled`, this keeps the focus on the button while the current values load.
  const action = (run: () => void) => ({
    "aria-disabled": disabled, onClick: () => { if (!disabled) run(); },
    sx: { "&[aria-disabled=true]": { opacity: 0.4, cursor: "default" } },
  });

  async function saveEdit(template: Template, fields: TemplateFields) {
    setProblem(undefined);
    const result = await change.run(() => budgetApi.changeTemplate(template, fields), setProblem);
    if (result !== "invalid") setEdit(undefined);
  }
  const askStop = (template: Template) => setQuestion({
    title: `Stop repeating “${template.name}”?`, action: "Stop",
    text: <Typography>New months will not get it. What is already planned stays.</Typography>,
    run: async () => await change.run(() => budgetApi.stopTemplate(template)) === "saved" ? heading.current : null,
  });
  return (
    <Panel>
      <Stack component="section" spacing={3} aria-labelledby="templates">
        <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <Typography component="h2" variant="h6" id="templates" ref={heading} tabIndex={-1} sx={{ outline: "none" }}>What repeats</Typography>
          <Button variant="outlined" {...action(() => { adding.clear(); setAsked(true); })}>Add repeating item</Button>
        </Stack>
        <ErrorNotice error={notice} />
        {news ? <Alert severity="info">{news}</Alert> : null}
        {templates.length ? null : <Empty>Nothing repeats yet. Add your rent or salary once, and each new month will have it.</Empty>}
        {templates.map((template) => {
          const currency = currencies.find(({ id }) => id === template.currency_id);
          // Two can have the same name, so the buttons also say when each repeats.
          const label = `${template.name} (${format.schedule(template)})`;
          return (
            <Box key={template.id}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                <Typography component="h3" sx={{ fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" }}>{template.name}</Typography>
                <Typography sx={{ ...amountStyle, fontWeight: 600 }}>
                  {format.amount(template.amount, { currency_id: template.currency_id, currency_code: currency?.code ?? "XXX" })}
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {template.type === "income" ? "Income" : "Expense"} · {categories.find(({ id }) => id === template.category_id)?.name ?? `Category ${template.category_id}`}
              </Typography>
              <Typography variant="body2">{format.schedule(template)}</Typography>
              <Stack direction="row" sx={{ ml: -2, flexWrap: "wrap", columnGap: 2 }}>
                <Button aria-label={`Edit ${label}`} {...action(() => { setProblem(undefined); setEdit(template); })}>Edit</Button>
                <Button color="error" aria-label={`Stop ${label}`} {...action(() => askStop(template))}>Stop</Button>
              </Stack>
            </Box>
          );
        })}
      </Stack>
      {asked || adding.original ? <ItemDialog kind="template" title="Add repeating item" type={original?.type ?? "expense"}
        addTo={adding.original ? adding.original.month : month} wasAddedTo={adding.original?.month ? true : undefined}
        values={original && { ...original, schedule: original }}
        busy={adding.busy} locked={!!adding.original} error={adding.error} onClose={() => setAsked(false)}
        onSubmit={(fields, { schedule }, _, thisMonth) => {
          setAsked(true);
          keepCurrency(userId, fields.currency_id);
          void adding.submit({ template: { ...fields, ...schedule! }, ...(thisMonth && month ? { month } : {}) });
        }} /> : null}
      {edit ? <ItemDialog kind="template" title={`Edit ${edit.name}`} type={edit.type} values={{ ...edit, schedule: edit }}
        busy={change.busy} error={problem} onClose={() => setEdit(undefined)}
        onSubmit={(fields, { schedule }) => void saveEdit(edit, { ...fields, ...schedule! })} /> : null}
      <Question asked={question} busy={change.busy} disabled={disabled} onClose={() => setQuestion(undefined)} />
    </Panel>
  );
}
