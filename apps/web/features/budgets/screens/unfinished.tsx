import { useState } from "react";
import NextLink from "next/link";
import { Box, Button, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import { Panel } from "../../../components/finance/shared";
import { recordHref } from "../../../lib/planned-item";
import type { BudgetAccount, BudgetItem, ItemLink } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { itemNames } from "../logic/item-names";
import { amountStyle } from "./figures";
import { ItemPayments, ItemStatusChip } from "./item-payments";

/** What the last started month left to pay or receive. The API decides what is unfinished. */
export function Unfinished({ items, accounts, action, onCarry, onLink, onUnlink }: {
  items: BudgetItem[];
  accounts: BudgetAccount[];
  action: (run: () => void) => object;
  /** All of them, or none. */
  onCarry: (items: BudgetItem[]) => void;
  onLink: (item: BudgetItem) => void;
  onUnlink: (item: BudgetItem, link: ItemLink) => void;
}) {
  const format = useBudgetFormat();
  const [ticked, setTicked] = useState<number[]>([]);
  // One that was paid or carried over meanwhile leaves the list.
  const chosen = items.filter(({ id }) => ticked.includes(id));
  const all = chosen.length === items.length;
  if (!items.length) return null;
  // They all come from the same month.
  const month = format.month(items[0]!.expected_date.slice(0, 7));
  // Something planned twice a month is there twice.
  const names = itemNames(items, format.day);
  return (
    <Panel>
      <Stack component="section" spacing={3} aria-labelledby="budget-unfinished">
        <div>
          <Typography component="h2" variant="h6" id="budget-unfinished">Left from {month}</Typography>
          <Typography color="text.secondary">
            Not in this month’s figures. Choose what you still expect to pay or receive, and carry it over.
          </Typography>
        </div>
        {items.length > 1 ? <FormControlLabel label="Select all" control={
          <Checkbox checked={all} indeterminate={!!chosen.length && !all} onChange={() => setTicked(all ? [] : items.map(({ id }) => id))} />} /> : null}
        {items.map((item) => {
          // This month can have its own copy, with the same name.
          const label = `${names.get(item.id)} (${month})`;
          return (
            <Box key={item.id}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                <Stack direction="row" sx={{ alignItems: "center", minWidth: 0, ml: -2 }}>
                  <Checkbox checked={ticked.includes(item.id)} slotProps={{ input: { "aria-label": `Choose ${label}` } }}
                    onChange={() => setTicked(ticked.includes(item.id) ? ticked.filter((id) => id !== item.id) : [...ticked, item.id])} />
                  <Typography component="h3" sx={{ fontWeight: 700, minWidth: 0 }}>{item.name}</Typography>
                </Stack>
                <Typography sx={{ ...amountStyle, fontWeight: 600 }}>{format.amount(item.unpaid_amount, item)}</Typography>
              </Stack>
              <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="body2" color="text.secondary">
                  {item.type === "income" ? "Income" : "Expense"} · {format.day(item.expected_date)}
                </Typography>
                <ItemStatusChip item={item} />
              </Stack>
              <ItemPayments item={{ ...item, name: label }} action={action} onRemove={(link) => onUnlink({ ...item, name: label }, link)} />
              <Stack direction="row" sx={{ ml: -2, flexWrap: "wrap", columnGap: 2 }}>
                <Button component={NextLink} href={recordHref({ ...item, amount: item.unpaid_amount }, accounts)}
                  aria-label={`Record ${item.type === "income" ? "income" : "payment"} for ${label}`}>
                  Record {item.type === "income" ? "income" : "payment"}
                </Button>
                <Button aria-label={`Link a transaction to ${label}`} {...action(() => onLink({ ...item, name: label }))}>Link transaction</Button>
              </Stack>
            </Box>
          );
        })}
        <div><Button variant="outlined" disabled={!chosen.length} {...action(() => onCarry(chosen))}>Carry over selected</Button></div>
      </Stack>
    </Panel>
  );
}
