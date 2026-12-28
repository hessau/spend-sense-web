import type { MonthBudget } from "../api/models";
import { useChange } from "../logic/use-change";
import { Accounts } from "./accounts";
import { CardPayments } from "./cards";
import { Figures } from "./figures";
import { Items } from "./items";

export function MonthView({ budget, stale, finish }: {
  budget: MonthBudget & { saved: true };
  stale: boolean;
  finish: (error?: unknown, news?: string) => void;
}) {
  const change = useChange(finish);
  return (
    <>
      <Figures figures={budget.figures} />
      <Items budget={budget} stale={stale} change={change} finish={finish} />
      <CardPayments cards={budget.cards} />
      <Accounts budget={budget} stale={stale} change={change} />
    </>
  );
}
