import { getWebConfig } from "./env";
// The person's saved time zone decides which day and month a moment belongs to, as it does in the API's budgets.
// Until one is saved, days are the device's, as before. Nothing here calculates money or a budget date.

const parts = (instant: Date, zone: string) => {
  const found = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${found.year}-${found.month}-${found.day}T${found.hour}:${found.minute}`;
};
const asUtc = (wall: string) => new Date(`${wall.length === 10 ? `${wall}T00:00` : wall}:00Z`).getTime();

/** What a clock in the zone shows at this moment, as `YYYY-MM-DDTHH:mm`, which is what a date-and-time field holds. */
export function wallTime(zone: string | null | undefined, iso?: string) {
  const instant = iso ? new Date(iso) : new Date();
  if (!zone) return new Date(instant.getTime() - instant.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return parts(instant, zone);
}
/** The moment at which a clock in the zone shows this `YYYY-MM-DDTHH:mm` or, for a day, its midnight. */
export function instantAt(zone: string | null | undefined, wall: string) {
  if (!zone) return new Date(wall.length === 10 ? `${wall}T00:00:00` : wall).toISOString();
  const wanted = asUtc(wall);
  // The zone's distance from UTC depends on the moment, so the first answer is corrected once more.
  let guess = wanted;
  for (let i = 0; i < 2; i++) guess = wanted - (asUtc(parts(new Date(guess), zone)) - guess);
  return new Date(guess).toISOString();
}
/** The period from the first day through the last, as the moments the API filters by. */
export function dateQuery(from: string, to: string, zone?: string | null) {
  const query = new URLSearchParams();
  if (from) query.set("from", instantAt(zone, from));
  if (to) {
    const next = new Date(`${to}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    query.set("to", instantAt(zone, next.toISOString().slice(0, 10)));
  }
  return query;
}
/** A moment as the person reads it: in the saved zone when there is one. */
export const showMoment = (iso: string, zone?: string | null) =>
  new Date(iso).toLocaleString(getWebConfig().locale, zone ? { timeZone: zone } : undefined);
