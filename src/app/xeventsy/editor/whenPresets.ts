import { fromLocalInput, toLocalInput } from "../eventModal";

export const END_PRESETS: Array<{ label: string; days: number }> = [
  { label: "Run 3 days", days: 3 },
  { label: "Run 7 days", days: 7 },
  { label: "Run 30 days", days: 30 }
];

function localString(date: Date): string {
  return toLocalInput(date.toISOString());
}

/** "Start now": the current local time as a datetime-local value. */
export function startNow(now: Date = new Date()): string {
  return localString(now);
}

/** The end time `days` days after the start (or after now when the start is empty or invalid). */
export function endAfterDays(startLocal: string, days: number, now: Date = new Date()): string {
  const iso = fromLocalInput(startLocal);
  const base = iso ? new Date(iso) : new Date(now.getTime());
  base.setDate(base.getDate() + days);
  return localString(base);
}
