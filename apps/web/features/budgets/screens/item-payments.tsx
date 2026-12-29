import NextLink from "next/link";
import { Button, Chip, Link, Stack, Typography } from "@mui/material";
import type { BudgetItem, ItemLink } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { amountStyle } from "./figures";

const words = {
  income: { unpaid: "Not received", partially_paid: "Partly received", paid: "Received" },
  expense: { unpaid: "Unpaid", partially_paid: "Partly paid", paid: "Paid" },
} as const;

export function ItemStatusChip({ item }: { item: Pick<BudgetItem, "type" | "status"> }) {
  return <Chip size="small" variant={item.status === "unpaid" ? "outlined" : "filled"}
    color={item.status === "paid" ? "success" : "default"} label={words[item.type][item.status]} />;
}

/** What was planned next to what was really paid or received, and the transactions behind it. */
export function ItemPayments({ item, action, onRemove }: {
  item: BudgetItem;
  action: (run: () => void) => object;
  onRemove: (link: ItemLink) => void;
}) {
  const format = useBudgetFormat();
  const onCard = item.links.some(({ on_card }) => on_card);
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <Typography variant="body2">
        Projected {format.amount(item.amount, item)} · Real {format.amount(item.linked_amount, item)} · {format.amount(item.unpaid_amount, item)} left
      </Typography>
      {onCard ? (
        <Typography variant="body2" color="text.secondary">
          {format.amount(item.on_card_amount, item)} of it was bought with a card. You pay it with that card’s bill.
        </Typography>
      ) : null}
      {item.links.length ? <Stack component="ul" aria-label={`Transactions for ${item.name}`} sx={{ m: 0, p: 0, listStyle: "none" }}>
        {item.links.map((link) => (
          <Stack component="li" key={link.id} direction="row" spacing={2} sx={{ alignItems: "center", justifyContent: "space-between" }}>
            <Typography variant="body2" sx={{ minWidth: 0 }}>
              <Link component={NextLink} href={`/transactions/${link.transaction_id}?returnTo=/budgets`}>{link.description}</Link>
              {" · "}{format.moment(link.transaction_date)}{link.final_payment ? " · Final payment" : ""}
            </Typography>
            <Stack direction="row" sx={{ alignItems: "center", flexShrink: 0 }}>
              <Typography variant="body2" sx={amountStyle}>{format.amount(link.amount, item)}</Typography>
              <Button size="small" aria-label={`Unlink ${link.description} from ${item.name}`} {...action(() => onRemove(link))}>Unlink</Button>
            </Stack>
          </Stack>
        ))}
      </Stack> : null}
    </Stack>
  );
}
