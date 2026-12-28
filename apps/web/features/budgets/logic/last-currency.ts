const key = (userId: number) => `spendsense:budget:last-currency:${userId}`;

/** The currency of the item this person added last in this browser. */
export function lastCurrency(userId: number) {
  return Number(localStorage.getItem(key(userId))) || undefined;
}
export function keepCurrency(userId: number, currencyId: number) {
  try {
    localStorage.setItem(key(userId), String(currencyId));
  } catch {
    // Only the suggestion is lost.
  }
}
