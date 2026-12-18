export const BUSINESS_TIMEZONE = "Asia/Phnom_Penh";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatUsd(amount: number): string {
  return usdFormatter.format(amount);
}

/** Riel with the \u17db sign, no decimals: 54200 -> \u17db54,200 */
export function formatKhr(amount: number): string {
  return `\u17db${Math.round(amount).toLocaleString("en-US")}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUSINESS_TIMEZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUSINESS_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";

  const date = new Date(iso);

  return Number.isNaN(date.getTime()) ? "-" : dateTimeFormatter.format(date);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "-";

  const date = new Date(iso);

  return Number.isNaN(date.getTime()) ? "-" : timeFormatter.format(date);
}

/** Today's date in the business timezone as Y-m-d (what the daily-summary endpoint expects). */
export function todayInPhnomPenh(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** A timestamp as Y-m-d in the business timezone. */
export function dateInPhnomPenh(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : new Date();

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Y-m-d as a readable date: 2026-12-18 -> Dec 18, 2026. */
export function formatLongDate(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);

  if (!year || !month || !day) return ymd;

  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function formatOrderNumber(id: number): string {
  return `#${id.toString().padStart(5, "0")}`;
}
