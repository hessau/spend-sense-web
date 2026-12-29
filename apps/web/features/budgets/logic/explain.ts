import { ApiError } from "../../../lib/api/client";
import { hasUnknownOutcome } from "../../../lib/financial-operations";

const refusals: Record<string, string> = {
  budget_version_conflict: "This changed in another tab or device, so your change was not saved. The current values are shown. Try again.",
  budget_month_not_current: "The month has ended, so your change was not saved. The new month is shown.",
  budget_nothing_to_carry_over: "Nothing is left of one of these items, so none was carried over. The current values are shown.",
  budget_month_exists: "This month was already started in another tab or device.",
  budget_already_set_up: "Budgets were already set up in another tab or device.",
  budget_roles_required: "An account was added after this page loaded. Choose its role and try again.",
  budget_already_linked: "This transaction is already linked to this item. The current values are shown.",
  budget_link_mismatch: "The item or the transaction changed, and they no longer have the same type and currency. The current values are shown.",
  budget_link_too_large: "The transaction does not have that much left to link. The current values are shown. Try again.",
  budget_has_links: "Unlink this item’s transactions before changing its type or currency.",
  budget_item_does_not_repeat: "This no longer repeats, so your change was not saved. The current values are shown.",
  not_found: "Something you chose is no longer available, so your change was not saved. The current values are shown.",
};

/** The person can correct what they typed; nothing else has changed. */
export function isInputError(error: unknown) {
  return error instanceof ApiError && [400, 422].includes(error.status);
}

/** Says what happened to a change, for a page that is loading the current values again. */
export function explain(error: unknown) {
  if (hasUnknownOutcome(error))
    return new Error("The response was lost. The page shows what is saved now. Check it before you try again.");
  const refusal = error instanceof ApiError && refusals[error.code];
  return refusal ? new Error(refusal) : error;
}
