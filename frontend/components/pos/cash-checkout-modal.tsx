"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Banknote, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage, stockShortages } from "@/lib/api/errors";
import { formatKhr, formatUsd } from "@/lib/format";
import { fromCents, toCents } from "@/lib/money";
import { cashTenderedSchema } from "@/schemas/checkout";
import { selectCheckoutItems, selectTotals, useCartStore } from "@/stores/cart-store";
import type { CashCheckoutResult, Order, Quote, StockShortage } from "@/types/order";

const QUICK_AMOUNTS = [5, 10, 20, 50, 100] as const;

interface CashCheckoutModalProps {
  onClose: () => void;
  onPaid: (order: Order) => void;
}

export function CashCheckoutModal({ onClose, onPaid }: CashCheckoutModalProps) {
  const lines = useCartStore((state) => state.lines);
  const applyShortages = useCartStore((state) => state.applyShortages);
  const clear = useCartStore((state) => state.clear);
  const syncFromQuote = useCartStore((state) => state.syncFromQuote);
  const queryClient = useQueryClient();

  // Snapshot of the cart when the modal opened: what we quote is what we charge.
  const [items] = useState(() => selectCheckoutItems(lines));
  const [previewTotal] = useState(() => selectTotals(lines).total);
  const [tendered, setTendered] = useState("");
  const [checkoutShortages, setCheckoutShortages] = useState<StockShortage[]>([]);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const quote = useQuery({
    queryKey: ["quote", items],
    queryFn: ({ signal }) => api<Quote>("orders/quote", { method: "POST", body: { items }, signal }),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  const quoteShortages = stockShortages(quote.error);

  useEffect(() => {
    if (quoteShortages) {
      applyShortages(quoteShortages);
      // Show the new stock badges on the menu right away.
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    }
  }, [quoteShortages, applyShortages, queryClient]);

  // The quote is the truth: bring the cart's prices and stock caps in line with it.
  const quoted = quote.data;

  useEffect(() => {
    if (quoted) syncFromQuote(quoted.items);
  }, [quoted, syncFromQuote]);

  const priceChanged = quoted !== undefined && toCents(quoted.total_price) !== toCents(previewTotal);

  const total = quote.data?.total_price ?? 0;
  const amount = Number.parseFloat(tendered);
  const hasAmount = Number.isFinite(amount) && tendered.trim() !== "";
  const changeCents = hasAmount ? toCents(amount) - toCents(total) : 0;
  const enough = hasAmount && changeCents >= 0;

  const checkout = useMutation({
    mutationFn: (cashTendered: number) =>
      api<CashCheckoutResult>("orders/checkout/cash", {
        method: "POST",
        body: { items, cash_tendered: cashTendered },
      }),
    onSuccess: ({ order }) => {
      clear();
      onPaid(order);
    },
    onError: (error) => {
      const found = stockShortages(error);

      if (found) {
        applyShortages(found);
        setCheckoutShortages(found);
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        return;
      }

      if (error instanceof ApiError && error.fieldErrors?.cash_tendered?.[0]) {
        setFieldError(error.fieldErrors.cash_tendered[0]);
        return;
      }

      toast.error(errorMessage(error, "Checkout failed."));
    },
  });

  const quickButtons = useMemo(
    () => [
      { label: "Exact", value: total },
      ...QUICK_AMOUNTS.map((value) => ({ label: `$${value}`, value })),
    ],
    [total],
  );

  function submit() {
    setFieldError(null);

    const parsed = cashTenderedSchema(total).safeParse({
      cash_tendered: hasAmount ? amount : undefined,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Invalid amount");
      return;
    }

    checkout.mutate(parsed.data.cash_tendered);
  }

  const shortages = checkoutShortages.length > 0 ? checkoutShortages : (quoteShortages ?? []);
  const blocked = shortages.length > 0;

  return (
    <Dialog open onOpenChange={(open) => !open && !checkout.isPending && onClose()}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Banknote className="size-5 text-emerald-700" aria-hidden /> Cash payment
          </DialogTitle>
          <DialogDescription>Enter the cash received from the customer.</DialogDescription>
        </DialogHeader>

        {quote.isPending ? (
          <div className="flex justify-center p-10">
            <Loader2 className="size-6 animate-spin text-slate-500" aria-label="Loading total" />
          </div>
        ) : blocked ? (
          <div role="alert" className="space-y-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950">
            <p className="flex items-center gap-2 font-semibold">
              <AlertCircle className="size-5" aria-hidden /> Not enough stock
            </p>
            <ul className="list-disc space-y-1 pl-6 text-sm">
              {shortages.map((shortage) => (
                <li key={shortage.product_id}>
                  <strong>{shortage.product_name}</strong>: requested {shortage.requested}, only{" "}
                  {shortage.available} available. The cart was adjusted.
                </li>
              ))}
            </ul>
            <Button onClick={onClose} className="h-12 w-full bg-slate-900 text-white hover:bg-slate-800">
              Review order
            </Button>
          </div>
        ) : quote.isError ? (
          <div role="alert" className="space-y-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-950">
            <p className="font-semibold">Could not get the total</p>
            <p className="text-sm">{errorMessage(quote.error)}</p>
            <Button onClick={() => void quote.refetch()} className="h-12 bg-slate-900 text-white">
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {priceChanged ? (
              <div role="status" className="rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-sm font-medium text-amber-950">
                Prices or stock changed since you built this order. The total below is the current one
                (was {formatUsd(previewTotal)}).
              </div>
            ) : null}

            <div className="rounded-xl bg-slate-900 p-4 text-white">
              <p className="text-sm text-slate-300">Total due</p>
              <p className="text-4xl font-extrabold tabular-nums">{formatUsd(quote.data.total_price)}</p>
              <p className="mt-1 text-sm tabular-nums text-slate-300">
                {formatKhr(quote.data.total_khr)} Â· rate {quote.data.exchange_rate.toLocaleString("en-US")}
              </p>
              <dl className="mt-3 flex gap-6 border-t border-slate-700 pt-2 text-xs tabular-nums text-slate-300">
                <div>
                  <dt>Subtotal</dt>
                  <dd className="text-sm text-white">{formatUsd(quote.data.sub_total_price)}</dd>
                </div>
                <div>
                  <dt>Tax ({quote.data.tax_rate}%)</dt>
                  <dd className="text-sm text-white">{formatUsd(quote.data.tax_amount)}</dd>
                </div>
              </dl>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {quickButtons.map((button) => {
                const disabled = toCents(button.value) < toCents(total);

                return (
                  <Button
                    key={button.label}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => {
                      setTendered(String(fromCents(toCents(button.value))));
                      setFieldError(null);
                    }}
                    className="h-14 border-2 border-slate-300 text-base font-bold"
                  >
                    {button.label}
                  </Button>
                );
              })}
            </div>

            <div className="space-y-2">
              <label htmlFor="cash-tendered" className="text-sm font-semibold text-slate-900">
                Cash received (USD)
              </label>
              <Input
                id="cash-tendered"
                inputMode="decimal"
                type="number"
                min={0}
                step="0.01"
                value={tendered}
                autoFocus
                onChange={(event) => {
                  setTendered(event.target.value);
                  setFieldError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") submit();
                }}
                aria-invalid={fieldError ? true : undefined}
                className="h-14 border-2 border-slate-300 text-2xl font-bold tabular-nums"
              />
              {fieldError ? <p className="text-sm font-medium text-red-700">{fieldError}</p> : null}
            </div>

            <div
              className={
                enough
                  ? "flex items-center justify-between rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4"
                  : "flex items-center justify-between rounded-xl border-2 border-slate-200 bg-slate-50 p-4"
              }
              aria-live="polite"
            >
              <span className="font-semibold text-slate-900">Change due</span>
              <span className="text-3xl font-extrabold tabular-nums text-slate-900">
                {enough ? formatUsd(fromCents(changeCents)) : "$0.00"}
              </span>
            </div>

            <Button
              type="button"
              disabled={!enough || checkout.isPending}
              onClick={submit}
              className="h-14 w-full bg-emerald-700 text-lg font-bold text-white hover:bg-emerald-800"
            >
              {checkout.isPending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
              {checkout.isPending ? "Processing..." : "Complete payment"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
