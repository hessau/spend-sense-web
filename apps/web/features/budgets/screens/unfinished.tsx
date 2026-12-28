import NextLink from "next/link";
import { Box, Button, Stack, Typography } from "@mui/material";
import { Panel } from "../../../components/finance/shared";
import { recordHref } from "../../../lib/planned-item";
import type { BudgetItem, ItemLink } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { amountStyle } from "./figures";
import { ItemPayments, ItemStatusChip } from "./item-payments";

/** What the last started month left to pay or receive. The API decides what is unfinished. */
export function Unfinished({ items, action, onCarry, onLink, onUnlink }: {
  items: BudgetItem[];
  action: (run: () => void) => object;
  onCarry: (item: BudgetItem) => void;
  onLink: (item: BudgetItem) => void;
  onUnlink: (item: BudgetItem, link: ItemLink) => void;
}) {
  const format = useBudgetFormat();
  if (!items.length) return null;
  // They all come from the same month.
  const month = format.month(items[0]!.expected_date.slice(0, 7));
  return (
    <Panel>
      <Stack component="section" spacing={3} aria-labelledby="budget-unfinished">
        <div>
          <Typography component="h2" variant="h6" id="budget-unfinished">Left from {month}</Typography>
          <Typography color="text.secondary">
            Not in this month’s figures. Carry over what you still expect to pay or receive.
          </Typography>
        </div>
        {items.map((item) => {
          // This month can have its own copy, with the same name.
          const label = `${item.name} (${month})`;
          return (
            <Box key={item.id}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                <Typography component="h3" sx={{ fontWeight: 700, minWidth: 0 }}>{item.name}</Typography>
                <Typography sx={{ ...amountStyle, fontWeight: 600 }}>{format.amount(item.unpaid_amount, item)}</Typography>
              </Stack>
              <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="body2" color="text.secondary">
                  {item.type === "income" ? "Income" : "Expense"} · {format.day(item.expected_date)}
                </Typography>
                <ItemStatusChip item={item} />
              </Stack>
              <ItemPayments item={{ ...item, name: label }} action={action} onRemove={(link) => onUnlink(item, link)} />
              <Stack direction="row" sx={{ ml: -2, flexWrap: "wrap", columnGap: 2 }}>
                <Button aria-label={`Carry over ${label}`} {...action(() => onCarry(item))}>Carry over</Button>
                <Button component={NextLink} href={recordHref({ ...item, amount: item.unpaid_amount })}
                  aria-label={`Record ${item.type === "income" ? "income" : "payment"} for ${label}`}>
                  Record {item.type === "income" ? "income" : "payment"}
                </Button>
                <Button aria-label={`Link a transaction to ${label}`} {...action(() => onLink({ ...item, name: label }))}>Link transaction</Button>
              </Stack>
            </Box>
          );
        })}
      </Stack>
    </Panel>
  );
}
