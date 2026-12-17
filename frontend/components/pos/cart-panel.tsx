"use client";

import { useMemo, useState } from "react";
import { Banknote, Minus, Plus, QrCode, ShoppingCart, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { selectItemCount, selectTotals, useCartStore } from "@/stores/cart-store";

interface CartPanelProps {
  onPayCash: () => void;
  onPayQr: () => void;
}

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

  const [confirmingClear, setConfirmingClear] = useState(false);

  const totals = useMemo(() => selectTotals(lines), [lines]);
  const isEmpty = lines.length === 0;
  const shortageList = Object.values(shortages);

  return (
    <aside
      aria-label="Current order"
      className="flex max-h-[calc(100svh-6rem)] flex-col overflow-hidden rounded-xl border-2 border-slate-200 bg-white lg:sticky lg:top-20"
    >
      <div className="flex items-center justify-between border-b-2 border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <ShoppingCart className="size-5" aria-hidden />
          Current Order
          {itemCount > 0 ? (
            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs tabular-nums text-white">
              {itemCount}
            </span>
          ) : null}
        </h2>

        {!isEmpty ? (
          confirmingClear ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  clear();
                  setConfirmingClear(false);
                }}
                className="h-9 bg-red-700 text-white hover:bg-red-800"
              >
                Clear all
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirmingClear(false)}
                className="h-9 border-2 border-slate-300"
              >
                Keep
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingClear(true)}
              className="h-9 font-semibold text-red-700 hover:bg-red-50 hover:text-red-800"
            >
              <Trash2 className="size-4" aria-hidden /> Clear
            </Button>
          )
        ) : null}
      </div>

      {shortageList.length > 0 ? (
        <div role="alert" className="border-b-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-950">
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

      <div className="min-h-40 flex-1 overflow-y-auto">
        {isEmpty ? (
          <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 p-8 text-center text-slate-600">
            <ShoppingCart className="size-10 text-slate-300" aria-hidden />
            <p className="font-semibold text-slate-900">Order is empty</p>
            <p className="text-sm">Tap a product to add it.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {lines.map((line) => {
              const shortage = shortages[line.product_id];
              const atMax = line.quantity >= line.stock_quantity;

              return (
                <li
                  key={line.product_id}
                  className={cn(
                    "space-y-2 px-4 py-3 transition-colors",
                    lastTouched === line.product_id && "bg-slate-100 shadow-[inset_4px_0_0_0_#0f172a]",
                    shortage && "bg-amber-50",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-tight text-slate-900">{line.name}</p>
                    <button
                      type="button"
                      onClick={() => remove(line.product_id)}
                      aria-label={`Remove ${line.name}`}
                      className="flex size-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => decrement(line.product_id)}
                        aria-label={`Decrease ${line.name}`}
                        className="flex size-11 items-center justify-center rounded-lg border-2 border-slate-300 text-slate-900 active:bg-slate-100"
                      >
                        <Minus className="size-4" aria-hidden />
                      </button>
                      <span className="w-10 text-center text-lg font-bold tabular-nums" aria-live="polite">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => increment(line.product_id)}
                        disabled={atMax}
                        aria-label={`Increase ${line.name}`}
                        className="flex size-11 items-center justify-center rounded-lg border-2 border-slate-300 text-slate-900 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="size-4" aria-hidden />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-bold tabular-nums text-slate-900">
                        {formatUsd(line.price * line.quantity)}
                      </p>
                      <p className="text-xs tabular-nums text-slate-600">
                        {formatUsd(line.price)} each
                      </p>
                    </div>
                  </div>

                  {atMax ? (
                    <p className="text-xs font-semibold text-amber-800">
                      Max available: {line.stock_quantity}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t-2 border-slate-200 bg-slate-50 p-4">
        <dl className="space-y-1 text-sm tabular-nums text-slate-700">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatUsd(totals.subTotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Tax</dt>
            <dd>{formatUsd(totals.tax)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-300 pt-2 text-2xl font-extrabold text-slate-900">
            <dt>Total</dt>
            <dd>{formatUsd(totals.total)}</dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            disabled={isEmpty}
            onClick={onPayCash}
            className="h-14 bg-emerald-700 text-base font-bold text-white hover:bg-emerald-800"
          >
            <Banknote className="size-5" aria-hidden /> Pay Cash
          </Button>
          <Button
            type="button"
            disabled={isEmpty}
            onClick={onPayQr}
            className="h-14 bg-red-700 text-base font-bold text-white hover:bg-red-800"
          >
            <QrCode className="size-5" aria-hidden /> Bakong KHQR
          </Button>
        </div>
        <p className="text-center text-xs text-slate-600">
          Final price is confirmed by the server at checkout.
          <span className="hidden lg:inline">
            {" "}
            Keys: <kbd className="rounded border border-slate-400 px-1">+</kbd>{" "}
            <kbd className="rounded border border-slate-400 px-1">-</kbd> change the highlighted item,{" "}
            <kbd className="rounded border border-slate-400 px-1">/</kbd> search.
          </span>
        </p>
      </div>
    </aside>
  );
}
