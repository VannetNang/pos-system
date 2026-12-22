"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCopy, Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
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
import { DEFAULT_PUBLIC_SETTINGS, publicSettingsQueryOptions } from "@/lib/query/settings";
import { receiptFileName, receiptToText } from "@/lib/receipt-text";
import { useReceiptFormat, type ReceiptFormat } from "@/lib/ui-prefs";
import { cn } from "@/lib/utils";
import type { Order } from "@/types/order";
import type { PublicSettings } from "@/types/settings";

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "receipt-strong text-base font-extrabold")}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

/** The receipt itself. Rendered twice: in the dialog, and in a print-only copy. */
function ReceiptBody({
  order,
  settings = DEFAULT_PUBLIC_SETTINGS,
}: {
  order: Order;
  settings?: PublicSettings;
}) {
  const items = order.items ?? [];

  return (
    <div className="receipt-root space-y-3 font-mono text-[13px] leading-snug tabular-nums text-slate-900">
      <div className="receipt-block text-center">
        <p className="receipt-strong text-base font-bold">{settings.store_name}</p>
        {settings.store_address ? <p>{settings.store_address}</p> : null}
        {settings.store_phone ? <p>{settings.store_phone}</p> : null}
      </div>

      <div className="receipt-block space-y-0.5 border-y border-dashed border-slate-400 py-2">
        <Line label="Order" value={formatOrderNumber(order.id)} />
        <Line label="Cashier" value={order.cashier?.name ?? "-"} />
        <Line label="Date" value={formatDateTime(order.paid_at ?? order.created_at)} />
        <Line label="Payment" value={order.payment_method === "cash" ? "Cash" : "Bakong KHQR"} />
      </div>

      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={`${item.product_id}-${item.price_at_sale}`}>
            <p className="font-semibold">{item.name ?? `Product #${item.product_id}`}</p>
            <div className="flex justify-between gap-3">
              <span>
                {item.quantity} x {formatUsd(item.price_at_sale)}
              </span>
              <span>{formatUsd(item.line_total)}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="receipt-block space-y-0.5 border-t border-dashed border-slate-400 pt-2">
        <Line label="Subtotal" value={formatUsd(order.sub_total_price)} />
        <Line label={`Tax (${order.tax_rate}%)`} value={formatUsd(order.tax_amount)} />
        <Line label="TOTAL (USD)" value={formatUsd(order.total_price)} strong />
        {order.total_khr !== null ? <Line label="TOTAL (KHR)" value={formatKhr(order.total_khr)} /> : null}
      </div>

      {order.payment_method === "cash" && order.cash_tendered !== null ? (
        <div className="receipt-block space-y-0.5 border-t border-dashed border-slate-400 pt-2">
          <Line label="Cash tendered" value={formatUsd(order.cash_tendered)} />
          <Line label="Change due" value={formatUsd(order.change_due ?? 0)} strong />
        </div>
      ) : null}

      <p className="text-center text-xs">*** Paid ***</p>
      {settings.receipt_footer ? (
        <p className="receipt-block border-t border-dashed border-slate-400 pt-2 text-center text-xs">
          {settings.receipt_footer}
        </p>
      ) : null}
    </div>
  );
}

const FORMATS: { value: ReceiptFormat; label: string }[] = [
  { value: "thermal", label: "80 mm thermal" },
  { value: "a4", label: "A4 / standard" },
];

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API needs a secure context; fall back to a hidden textarea.
    const area = document.createElement("textarea");

    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();

    const ok = document.execCommand("copy");

    document.body.removeChild(area);

    return ok;
  }
}

interface ReceiptModalProps {
  /** The order to show. If it came without items (order lists), they are fetched. */
  order: Order | null;
  onClose: () => void;
}

export function ReceiptModal({ order, onClose }: ReceiptModalProps) {
  const needsFetch = order !== null && order.items === undefined;
  const [format, setFormat] = useReceiptFormat();
  const [copied, setCopied] = useState(false);

  const full = useQuery({
    ...orderQueryOptions(order?.id ?? 0),
    enabled: needsFetch,
  });
  const settingsQuery = useQuery(publicSettingsQueryOptions());
  const receiptSettings = settingsQuery.data ?? DEFAULT_PUBLIC_SETTINGS;

  const resolved: Order | null = needsFetch ? (full.data ?? null) : order;

  async function copySummary() {
    if (!resolved) return;

    if (await copyText(receiptToText(resolved, receiptSettings))) {
      setCopied(true);
      toast.success("Receipt summary copied.");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Could not copy. Use Download instead.");
    }
  }

  function downloadSummary() {
    if (!resolved) return;

    const url = URL.createObjectURL(new Blob([receiptToText(resolved, receiptSettings)], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");

    link.href = url;
    link.download = receiptFileName(resolved);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open={order !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="no-print items-center text-center">
          <CheckCircle2 className="size-10 text-emerald-600" aria-hidden />
          <DialogTitle className="text-xl">{order ? `Receipt ${formatOrderNumber(order.id)}` : "Receipt"}</DialogTitle>
          <DialogDescription>Payment received. You can print this receipt.</DialogDescription>
        </DialogHeader>

        {resolved ? (
          <div className="mx-auto w-full max-w-[22rem] rounded-lg border-2 border-slate-200 bg-white p-4">
            <ReceiptBody order={resolved} settings={receiptSettings} />
          </div>
        ) : full.isError ? (
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-900">
            {errorMessage(full.error, "Could not load the receipt.")}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-2 p-8 text-sm text-slate-600">
            <Loader2 className="size-6 animate-spin text-[#0096c7]" aria-label="Loading receipt" />
            Loading receipt...
          </div>
        )}

        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <div role="radiogroup" aria-label="Paper format" className="inline-flex rounded-lg border-2 border-slate-300 p-1">
            {FORMATS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={format === option.value}
                onClick={() => setFormat(option.value)}
                className={cn(
                  "h-11 min-w-11 rounded-md px-3.5 text-xs font-semibold transition-colors sm:h-10 sm:px-3",
                  format === option.value ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!resolved}
              onClick={() => void copySummary()}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              <ClipboardCopy className="size-4" aria-hidden /> {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!resolved}
              onClick={downloadSummary}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              <Download className="size-4" aria-hidden /> .txt
            </Button>
          </div>
        </div>

        <DialogFooter className="no-print gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={!resolved}
            onClick={() => window.print()}
            className="h-12 border-2 border-slate-300 font-semibold"
          >
            <Printer className="size-4" aria-hidden /> Print Receipt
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

      {/* Print-only copy at the top level of <body>: dialog transforms cannot offset it, and the print CSS hides everything else. */}
      {resolved && typeof document !== "undefined"
        ? createPortal(
            <div id="receipt-print" data-format={format} className="hidden print:block">
              <style>
                {format === "thermal"
                  ? "@page { size: 80mm 297mm; margin: 0; }"
                  : "@page { size: A4; margin: 15mm; }"}
              </style>
              <ReceiptBody order={resolved} settings={receiptSettings} />
            </div>,
            document.body,
          )
        : null}
    </Dialog>
  );
}

export { ReceiptBody };
