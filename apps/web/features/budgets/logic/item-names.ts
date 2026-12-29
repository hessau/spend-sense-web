/** A name for each item, by ID, that no other item in the list has. After carrying one over, two can be called the same. */
export function itemNames(items: readonly { id: number; name: string; expected_date: string }[], day: (day: string) => string) {
  const names = new Map<number, string>();
  const seen = new Map<string, number>();
  for (const item of items) {
    const alone = items.filter(({ name }) => name === item.name).length === 1;
    const name = alone ? item.name : `${item.name} (${day(item.expected_date)})`;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    names.set(item.id, count === 1 ? name : `${name}, ${count}`);
  }
  return names;
}
