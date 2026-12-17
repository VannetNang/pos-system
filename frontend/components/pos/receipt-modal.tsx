"use client";

import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime, formatKhr, formatOrderNumber, formatUsd } from "@/lib/format";
import { orderQueryOptions } from "@/lib/query/orders";
import type { Order } from "@/types/order";

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? "flex justify-between text-base font-extrabold" : "flex justify-between"}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

/** The receipt itself. Rendered twice: in the dialog, and in a print-only copy. */
function ReceiptBody({ order }: { order: Order }) {
  const items = order.items ?? [];

  return (
    <div className="space-y-3 font-mono text-[13px] leading-snug text-slate-900">
      <div className="text-center">
        <p className="text-base font-bold">POS SYSTEM</p>
        <p>Thank you for your purchase</p>
      </div>

      <div className="space-y-0.5 border-y border-dashed border-slate-400 py-2">
        <Line label="Order" value={formatOrderNumber(order.id)} />
        <Line label="Cashier" value={order.cashier?.name ?? "-"} />
        <Line label="Date" value={formatDateTime(order.paid_at ?? order.created_at)} />
        <Line label="Payment" value={order.payment_method === "cash" ? "Cash" : "Bakong KHQR"} />
      </div>

      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={`${item.product_id}-${item.price_at_sale}`}>
            <p className="font-semibold">{item.name ?? `Product #${item.product_id}`}</p>
            <div className="flex justify-between tabular-nums">
              <span>
                {item.quantity} x {formatUsd(item.price_at_sale)}
              </span>
              <span>{formatUsd(item.line_total)}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="space-y-0.5 border-t border-dashed border-slate-400 pt-2">
        <Line label="Subtotal" value={formatUsd(order.sub_total_price)} />
        <Line label={`Tax (${order.tax_rate}%)`} value={formatUsd(order.tax_amount)} />
        <Line label="TOTAL (USD)" value={formatUsd(order.total_price)} strong />
        {order.total_khr !== null ? (
          <Line label="TOTAL (KHR)" value={formatKhr(order.total_khr)} />
        ) : null}
      </div>

      {order.payment_method === "cash" && order.cash_tendered !== null ? (
        <div className="space-y-0.5 border-t border-dashed border-slate-400 pt-2">
          <Line label="Cash tendered" value={formatUsd(order.cash_tendered)} />
          <Line label="Change due" value={formatUsd(order.change_due ?? 0)} strong />
        </div>
      ) : null}

      <p className="text-center text-xs">*** Paid ***</p>
    </div>
  );
}

interface ReceiptModalProps {
  /** The order to show. If it came without items (order lists), they are fetched. */
  order: Order | null;
  onClose: () => void;
}

export function ReceiptModal({ order, onClose }: ReceiptModalProps) {
  const needsFetch = order !== null && order.items === undefined;

  const full = useQuery({
    ...orderQueryOptions(order?.id ?? 0),
    enabled: needsFetch,
  });

  const resolved: Order | null = needsFetch ? (full.data ?? null) : order;

  return (
    <Dialog open={order !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-sm">
        <DialogHeader className="no-print items-center text-center">
          <CheckCircle2 className="size-10 text-emerald-600" aria-hidden />
          <DialogTitle className="text-xl">
            {order ? `Receipt ${formatOrderNumber(order.id)}` : "Receipt"}
          </DialogTitle>
          <DialogDescription>Payment received. You can print this receipt.</DialogDescription>
        </DialogHeader>

        {resolved ? (
          <div className="rounded-lg border-2 border-slate-200 bg-white p-4">
            <ReceiptBody order={resolved} />
          </div>
        ) : full.isError ? (
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-900">
            {errorMessage(full.error, "Could not load the receipt.")}
          </p>
        ) : (
          <div className="flex justify-center p-8">
            <Loader2 className="size-6 animate-spin text-slate-500" aria-label="Loading receipt" />
          </div>
        )}

        <DialogFooter className="no-print gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={!resolved}
            onClick={() => window.print()}
            className="h-12 border-2 border-slate-300 font-semibold"
          >
            <Printer className="size-4" aria-hidden /> Print
          </Button>
          <Button
            type="button"
            onClick={onClose}
            className="h-12 bg-slate-900 px-8 font-semibold text-white hover:bg-slate-800"
          >
            New order
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Print-only copy at the top level of <body>, so dialog transforms cannot offset it on paper. */}
      {resolved && typeof document !== "undefined"
        ? createPortal(
            <div id="receipt-print" className="hidden print:block">
              <ReceiptBody order={resolved} />
            </div>,
            document.body,
          )
        : null}
    </Dialog>
  );
}

export { ReceiptBody };
