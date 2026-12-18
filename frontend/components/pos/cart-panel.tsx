"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  Banknote,
  ImageOff,
  Minus,
  Pause,
  Plus,
  QrCode,
  RotateCcw,
  ShoppingCart,
  Trash2,
  TriangleAlert,
} from "lucide-react";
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
import { formatKhr, formatUsd } from "@/lib/format";
import { DEFAULT_PUBLIC_SETTINGS, publicSettingsQueryOptions } from "@/lib/query/settings";
import { cn } from "@/lib/utils";
import { selectItemCount, selectTotals, useCartStore } from "@/stores/cart-store";
import { useHeldOrdersStore, type HeldOrder } from "@/stores/held-orders-store";

interface CartPanelProps {
  onPayCash: () => void;
  onPayQr: () => void;
}

type PendingAction =
  | { type: "remove"; productId: number; name: string }
  | { type: "decrement"; productId: number; name: string }
  | { type: "clear" }
  | null;

export function CartPanel({ onPayCash, onPayQr }: CartPanelProps) {
  const lines = useCartStore((state) => state.lines);
  const shortages = useCartStore((state) => state.shortages);
  const itemCount = useCartStore(selectItemCount);
  const increment = useCartStore((state) => state.increment);
  const decrement = useCartStore((state) => state.decrement);
  const remove = useCartStore((state) => state.remove);
  const clear = useCartStore((state) => state.clear);
  const setLines = useCartStore((state) => state.setLines);
  const dismissShortages = useCartStore((state) => state.dismissShortages);
  const lastTouched = useCartStore((state) => state.lastTouched);
  const heldOrders = useHeldOrdersStore((state) => state.held);
  const holdOrder = useHeldOrdersStore((state) => state.hold);
  const discardHeld = useHeldOrdersStore((state) => state.discard);

  const [pending, setPending] = useState<PendingAction>(null);
  const [heldOpen, setHeldOpen] = useState(false);

  const settings = useQuery(publicSettingsQueryOptions());
  const taxRate = settings.data?.tax_rate_percent ?? DEFAULT_PUBLIC_SETTINGS.tax_rate_percent;
  const exchangeRate = settings.data?.exchange_rate_khr ?? DEFAULT_PUBLIC_SETTINGS.exchange_rate_khr;
  const totals = useMemo(() => selectTotals(lines, taxRate), [lines, taxRate]);
  const isEmpty = lines.length === 0;
  const shortageList = Object.values(shortages);

  function confirmPending() {
    if (!pending) return;

    if (pending.type === "remove") remove(pending.productId);
    else if (pending.type === "decrement") decrement(pending.productId);
    else clear();

    setPending(null);
  }

  function parkCurrentOrder() {
    if (lines.length === 0) return;
    holdOrder(lines);
    clear();
    toast.success("Order held. Start the next customer.");
  }

  function resumeHeld(order: HeldOrder) {
    setLines(order.lines);
    useHeldOrdersStore.getState().remove(order.id);
    setHeldOpen(false);
    toast.success("Held order resumed.");
  }

  const dialogTitle =
    pending?.type === "clear"
      ? "Clear all items?"
      : pending
        ? `Remove ${pending.name}?`
        : "";

  const dialogDescription =
    pending?.type === "clear"
      ? "This removes every item from the current order."
      : pending?.type === "decrement"
        ? "This item is the last one. It will be removed from the order."
        : "This item will be removed from the order.";

  return (
    <aside
      aria-label="Current order"
      className="flex max-h-[70svh] min-h-0 flex-col overflow-hidden rounded-xl border border-pos-line bg-pos-surface lg:h-full lg:max-h-none"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-pos-line px-4 py-3">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-bold text-pos-ink">
          <ShoppingCart className="size-5 shrink-0 text-pos-secondary" aria-hidden />
          <span className="truncate">
            Current Order ({itemCount} {itemCount === 1 ? "Item" : "Items"})
          </span>
        </h2>

        <div className="flex shrink-0 items-center gap-1">
          {!isEmpty ? (
            <button
              type="button"
              onClick={parkCurrentOrder}
              title="Hold this order"
              className="flex items-center gap-1 rounded-lg bg-[#0d253f] px-2 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#16385c]"
            >
              <Pause className="size-3.5" aria-hidden /> Hold
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setHeldOpen(true)}
            title="View held orders"
            className="flex items-center gap-1 rounded-lg border border-[#0d253f]/15 bg-white px-2 py-1.5 text-[11px] font-bold text-[#0d253f] transition-colors hover:border-[#0096c7] hover:bg-[#4cc9f0]/15"
          >
            <Archive className="size-3.5 text-[#0096c7]" aria-hidden /> Held ({heldOrders.length})
          </button>

          {!isEmpty ? (
            <button
              type="button"
              onClick={() => setPending({ type: "clear" })}
              aria-label="Clear all items"
              title="Clear all items"
              className="flex shrink-0 items-center justify-center rounded-lg p-1.5 text-pos-danger transition-colors hover:bg-pos-danger/10"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>

      {shortageList.length > 0 ? (
        <div
          role="alert"
          className="shrink-0 border-b border-pos-warn bg-[#fff4d6] px-4 py-3 text-xs text-[#946200]"
        >
          <p className="flex items-center gap-2 font-semibold">
            <TriangleAlert className="size-4" aria-hidden /> Stock changed
          </p>
          <ul className="mt-1 list-disc pl-6">
            {shortageList.map((shortage) => (
              <li key={shortage.product_id}>
                {shortage.product_name}: asked {shortage.requested}, only {shortage.available} left
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={dismissShortages}
            className="mt-2 text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="pos-scroll min-h-40 flex-1 overflow-y-auto px-3">
        {isEmpty ? (
          <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 p-8 text-center">
            <ShoppingCart className="size-10 text-pos-muted/40" aria-hidden />
            <p className="font-semibold text-pos-ink">No items yet</p>
            <p className="text-sm text-pos-muted">Add from the menu.</p>
          </div>
        ) : (
          <ul>
            {lines.map((line) => {
              const shortage = shortages[line.product_id];
              const atMax = line.quantity >= line.stock_quantity;

              return (
                <li
                  key={line.product_id}
                  className={cn(
                    "flex gap-3 border-b border-pos-line px-1 py-3 transition-colors last:border-b-0",
                    lastTouched === line.product_id && "bg-pos-accent/15",
                    shortage && "bg-[#fff4d6]",
                  )}
                >
                  <div className="size-[68px] shrink-0 overflow-hidden rounded-lg bg-pos-canvas">
                    {line.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={line.image_url}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-pos-muted/40">
                        <ImageOff className="size-6" aria-hidden />
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-pos-ink">
                        {line.name}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setPending({
                            type: "remove",
                            productId: line.product_id,
                            name: line.name,
                          })
                        }
                        aria-label={`Remove ${line.name}`}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-pos-danger transition-colors hover:bg-pos-danger/10"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 rounded-full bg-pos-secondary p-1 text-white">
                        <button
                          type="button"
                          onClick={() => {
                            if (line.quantity <= 1) {
                              setPending({
                                type: "decrement",
                                productId: line.product_id,
                                name: line.name,
                              });
                            } else {
                              decrement(line.product_id);
                            }
                          }}
                          aria-label={`Decrease ${line.name}`}
                          className="flex size-7 items-center justify-center rounded-full transition-colors hover:bg-white/20"
                        >
                          <Minus className="size-4" strokeWidth={3} aria-hidden />
                        </button>
                        <span
                          className="min-w-6 text-center text-sm font-bold tabular-nums"
                          aria-live="polite"
                        >
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => increment(line.product_id)}
                          disabled={atMax}
                          aria-label={`Increase ${line.name}`}
                          className="flex size-7 items-center justify-center rounded-full transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="size-4" strokeWidth={3} aria-hidden />
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-bold tabular-nums text-pos-ink">
                          {formatUsd(line.price * line.quantity)}
                        </p>
                        <p className="text-[11px] tabular-nums text-pos-muted">
                          {formatUsd(line.price)} each
                        </p>
                      </div>
                    </div>

                    {atMax ? (
                      <p className="text-[11px] font-semibold text-[#946200]">
                        Max available: {line.stock_quantity}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 space-y-3 border-t border-pos-line bg-pos-canvas/60 p-4">
        <dl className="space-y-1 text-sm tabular-nums text-pos-muted">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="text-pos-ink">{formatUsd(totals.subTotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Tax ({taxRate}%)</dt>
            <dd className="text-pos-ink">{formatUsd(totals.tax)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-pos-line pt-2 text-xl font-bold">
            <dt className="text-pos-ink">Total</dt>
            <dd className="tabular-nums text-pos-secondary">{formatUsd(totals.total)}</dd>
          </div>
          <div className="flex justify-end">
            <dd className="text-xs font-semibold tabular-nums text-slate-500">
              {formatKhr(totals.total * exchangeRate)}
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            disabled={isEmpty}
            onClick={onPayCash}
            className="h-12 bg-pos-success text-sm font-bold text-white hover:bg-[#2e9300] disabled:opacity-40"
          >
            <Banknote className="size-5" aria-hidden /> Pay Cash
          </Button>
          <Button
            type="button"
            disabled={isEmpty}
            onClick={onPayQr}
            className="h-12 bg-pos-secondary text-sm font-bold text-white hover:bg-[#007ea8] disabled:opacity-40"
          >
            <QrCode className="size-5" aria-hidden /> Bakong KHQR
          </Button>
        </div>
        <p className="text-center text-[11px] leading-relaxed text-pos-muted">
          Final price is confirmed by the server at checkout.
        </p>
      </div>

      <Dialog open={heldOpen} onOpenChange={(open) => (open ? setHeldOpen(true) : setHeldOpen(false))}>
        <DialogContent className="border-pos-line bg-pos-surface text-pos-ink sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-pos-ink">Held Orders ({heldOrders.length})</DialogTitle>
            <DialogDescription className="text-pos-muted">
              Parked carts stay on this terminal until you resume or discard them.
            </DialogDescription>
          </DialogHeader>

          {heldOrders.length === 0 ? (
            <p className="rounded-lg border border-dashed border-pos-line p-6 text-center text-sm text-pos-muted">
              No held orders. Use Hold to park the current cart.
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto">
              {heldOrders.map((order) => {
                const orderTotal = order.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

                return (
                  <li
                    key={order.id}
                    className="rounded-xl border border-pos-line bg-pos-canvas/60 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-pos-ink">{order.label}</p>
                        <p className="truncate text-xs text-pos-muted">
                          {order.lines.map((line) => `${line.quantity}× ${line.name}`).join(", ")}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold tabular-nums text-pos-ink">
                        {formatUsd(orderTotal)}
                      </span>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Button
                        type="button"
                        onClick={() => resumeHeld(order)}
                        className="h-9 flex-1 bg-pos-secondary text-xs font-bold text-white hover:bg-[#007ea8]"
                      >
                        <RotateCcw className="size-3.5" aria-hidden /> Resume
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => discardHeld(order.id)}
                        className="h-9 border-pos-line text-xs font-semibold text-pos-danger hover:bg-pos-danger/10"
                      >
                        <Trash2 className="size-3.5" aria-hidden /> Discard
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={pending !== null} onOpenChange={(open) => (open ? null : setPending(null))}>
        <DialogContent className="border-pos-line bg-pos-surface text-pos-ink sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-pos-ink">{dialogTitle}</DialogTitle>
            <DialogDescription className="text-pos-muted">{dialogDescription}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPending(null)}
              className="h-11 border-pos-line font-semibold text-pos-ink hover:bg-pos-canvas"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={confirmPending}
              className="h-11 bg-pos-danger font-semibold text-white hover:bg-[#b50323]"
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
