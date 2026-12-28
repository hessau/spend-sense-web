import type { MonthBudget } from "../api/models";
import { useChange } from "../logic/use-change";
import { Accounts } from "./accounts";
import { CardPayments } from "./cards";
import { Figures } from "./figures";

export function MonthView({ budget, stale, finish }: {
  budget: MonthBudget & { saved: true };
  stale: boolean;
  finish: (error?: unknown) => void;
}) {
  const change = useChange(finish);
  return (
    <>
      <Figures figures={budget.figures} />
      <CardPayments cards={budget.cards} />
      <Accounts budget={budget} stale={stale} change={change} />
    </>
  );
}
