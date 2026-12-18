"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  ImageOff,
  Minus,
  Plus,
  QrCode,
  ShoppingCart,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { selectItemCount, selectTotals, useCartStore } from "@/stores/cart-store";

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
  const dismissShortages = useCartStore((state) => state.dismissShortages);
  const lastTouched = useCartStore((state) => state.lastTouched);

  const [pending, setPending] = useState<PendingAction>(null);

  const totals = useMemo(() => selectTotals(lines), [lines]);
  const isEmpty = lines.length === 0;
  const shortageList = Object.values(shortages);

  function confirmPending() {
    if (!pending) return;

    if (pending.type === "remove") remove(pending.productId);
    else if (pending.type === "decrement") decrement(pending.productId);
    else clear();

    setPending(null);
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

        {!isEmpty ? (
          <button
            type="button"
            onClick={() => setPending({ type: "clear" })}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-pos-danger transition-colors hover:bg-pos-danger/10"
          >
            <Trash2 className="size-4" aria-hidden /> Clear All
          </button>
        ) : null}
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
            <dt>Tax</dt>
            <dd className="text-pos-ink">{formatUsd(totals.tax)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-pos-line pt-2 text-xl font-bold">
            <dt className="text-pos-ink">Total</dt>
            <dd className="tabular-nums text-pos-secondary">{formatUsd(totals.total)}</dd>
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
