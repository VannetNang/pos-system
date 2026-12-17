export const BUSINESS_TIMEZONE = "Asia/Phnom_Penh";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatUsd(amount: number): string {
  return usdFormatter.format(amount);
}

/** Riel with the áŸ› sign, no decimals: 54200 -> áŸ›54,200 */
export function formatKhr(amount: number): string {
  return `áŸ›${Math.round(amount).toLocaleString("en-US")}`;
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

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function formatOrderNumber(id: number): string {
  return `#${id.toString().padStart(5, "0")}`;
}
