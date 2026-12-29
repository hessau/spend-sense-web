import { ApiError } from "../../../lib/api/client";
import { hasUnknownOutcome } from "../../../lib/financial-operations";
import { budgetApi } from "../api/budget-api";
import type { BudgetItem } from "../api/models";

const aboutOneItem = ["budget_version_conflict", "budget_nothing_to_carry_over", "not_found"];
const quoted = (items: BudgetItem[]) => items.map(({ name }) => `“${name}”`).join(", ");

/**
 * The API moves all of them or none. When it moves none because of one item, or its answer is lost,
 * this looks at what is saved and tries once more with those that are still as the person saw them.
 * Each request carries versions, so nothing moves twice. Returns what to tell when some did not move.
 */
export async function carryOver(month: string, chosen: BudgetItem[]): Promise<string | undefined> {
  try {
    await budgetApi.carryOver(month, chosen);
    return undefined;
  } catch (error) {
    if (!hasUnknownOutcome(error) && !(error instanceof ApiError && aboutOneItem.includes(error.code))) throw error;
    const saved = await budgetApi.month(month).catch(() => { throw error; });
    const left = new Map(saved.unfinished_items.map((item) => [item.id, item]));
    const moved = chosen.filter(({ id }) => saved.items.some((item) => item.id === id));
    const same = chosen.filter(({ id, version, unpaid_amount }) =>
      left.get(id)?.version === version && left.get(id)?.unpaid_amount === unpaid_amount);
    if (same.length) await budgetApi.carryOver(month, same);
    else if (!moved.length) throw error;

    const changed = chosen.filter((item) => left.has(item.id) && !same.includes(item));
    const gone = chosen.filter((item) => !left.has(item.id) && !moved.includes(item));
    if (!changed.length && !gone.length) return undefined;
    const count = same.length + moved.length;
    return [
      count === 1 ? "1 item was carried over." : `${count} items were carried over.`,
      changed.length ? `${quoted(changed)} changed, so check ${changed.length === 1 ? "it and carry it" : "them and carry them"} over again.` : "",
      gone.length ? `Nothing is left to carry over of ${quoted(gone)}.` : "",
    ].filter(Boolean).join(" ");
  }
}
