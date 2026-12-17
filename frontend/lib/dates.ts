import { todayInPhnomPenh } from "@/lib/format";

/** Y-m-d plus/minus days (calendar arithmetic in UTC, so no DST/timezone drift). */
export function shiftDate(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);

  return Math.round((b - a) / 86_400_000);
}

/** The last `days` days ending today (business timezone), inclusive. */
export function rangeForDays(days: number): { from: string; to: string } {
  const to = todayInPhnomPenh();

  return { from: shiftDate(to, -(days - 1)), to };
}

export function formatShortDate(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
