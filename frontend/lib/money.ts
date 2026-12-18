/** Tax percent used for the instant cart preview. The server is the source of truth. */
export const TAX_RATE_PERCENT = Number(process.env.NEXT_PUBLIC_TAX_RATE ?? "10");

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export interface PricedLine {
  price: number;
  quantity: number;
}

export interface Totals {
  subTotal: number;
  tax: number;
  total: number;
}

/**
 * Preview totals computed in integer cents (no floating point drift).
 * Matches the backend OrderCalculationService; the quote endpoint confirms it.
 */
export function previewTotals(lines: PricedLine[], taxRatePercent: number = TAX_RATE_PERCENT): Totals {
  const subCents = lines.reduce(
    (sum, line) => sum + toCents(line.price) * line.quantity,
    0,
  );
  const taxCents = Math.round((subCents * taxRatePercent) / 100);

  return {
    subTotal: fromCents(subCents),
    tax: fromCents(taxCents),
    total: fromCents(subCents + taxCents),
  };
}
