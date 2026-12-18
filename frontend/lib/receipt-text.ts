import { formatDateTime, formatKhr, formatOrderNumber, formatUsd } from "@/lib/format";
import { DEFAULT_PUBLIC_SETTINGS } from "@/lib/query/settings";
import type { Order } from "@/types/order";
import type { PublicSettings } from "@/types/settings";

const WIDTH = 42; // characters on an 80 mm thermal roll

function center(text: string): string {
  const pad = Math.max(0, Math.floor((WIDTH - text.length) / 2));

  return " ".repeat(pad) + text;
}

function row(left: string, right: string): string {
  const gap = Math.max(1, WIDTH - left.length - right.length);

  return left + " ".repeat(gap) + right;
}

/** Plain-text receipt (monospace, 42 columns): for copy/paste, .txt download and quick testing without a printer. */
export function receiptToText(
  order: Order,
  settings: PublicSettings = DEFAULT_PUBLIC_SETTINGS,
): string {
  const rule = "-".repeat(WIDTH);
  const header = [center(settings.store_name)];

  if (settings.store_address) header.push(center(settings.store_address));
  if (settings.store_phone) header.push(center(settings.store_phone));

  const lines: string[] = [
    ...header,
    rule,
    row("Order", formatOrderNumber(order.id)),
    row("Cashier", order.cashier?.name ?? "-"),
    row("Date", formatDateTime(order.paid_at ?? order.created_at)),
    row("Payment", order.payment_method === "cash" ? "Cash" : "Bakong KHQR"),
    rule,
  ];

  for (const item of order.items ?? []) {
    lines.push(item.name ?? `Product #${item.product_id}`);
    lines.push(row(`  ${item.quantity} x ${formatUsd(item.price_at_sale)}`, formatUsd(item.line_total)));
  }

  lines.push(
    rule,
    row("Subtotal", formatUsd(order.sub_total_price)),
    row(`Tax (${order.tax_rate}%)`, formatUsd(order.tax_amount)),
    row("TOTAL (USD)", formatUsd(order.total_price)),
  );

  if (order.total_khr !== null) {
    lines.push(row("TOTAL (KHR)", formatKhr(order.total_khr)));
  }

  if (order.payment_method === "cash" && order.cash_tendered !== null) {
    lines.push(rule, row("Cash tendered", formatUsd(order.cash_tendered)), row("Change due", formatUsd(order.change_due ?? 0)));
  }

  lines.push(rule, center("*** Paid ***"));

  if (settings.receipt_footer) {
    lines.push("", center(settings.receipt_footer));
  }

  return lines.join("\n") + "\n";
}

export function receiptFileName(order: Order): string {
  return `receipt-${order.id.toString().padStart(5, "0")}.txt`;
}
