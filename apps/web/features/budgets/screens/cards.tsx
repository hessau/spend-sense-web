import NextLink from "next/link";
import { Link, Stack, Typography } from "@mui/material";
import { Panel } from "../../../components/finance/shared";
import { useFinance } from "../../../components/finance/workspace";
import type { BudgetCard } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { amountStyle } from "./figures";

export function CardPayments({ cards }: { cards: BudgetCard[] }) {
  const { cardsEnabled } = useFinance();
  const { amount } = useBudgetFormat();
  if (!cards.length) return null;
  return (
    <Panel>
      <Stack component="section" spacing={2} aria-labelledby="budget-cards">
        <Typography component="h2" variant="h6" id="budget-cards">Card payments due</Typography>
        {cards.map((card) => (
          <Stack key={card.account_id} spacing={0.5}>
            <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
              <Typography sx={{ fontWeight: 700 }}>{card.name}</Typography>
              <Typography sx={{ ...amountStyle, fontWeight: 600 }}>{amount(card.payment_due, card)}</Typography>
            </Stack>
            {card.closing_pending ? (
              <Typography>
                Newer purchases are missing from this amount until you close the finished bill.{" "}
                {cardsEnabled ? <Link component={NextLink} href={`/accounts/${card.account_id}/statements`}>Review {card.name} bills</Link> : null}
              </Typography>
            ) : null}
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}
