"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Banknote, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TouchNumpad } from "@/components/pos/touch-numpad";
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

type Currency = "usd" | "khr";

const USD_BILL_STEPS = [5, 10, 20, 50, 100] as const;
const KHR_BILLS = [10000, 20000, 50000, 100000, 200000] as const;
const MAX_QUICK_BUTTONS = 6;

/** Smart higher USD amounts strictly above the total. */
function usdQuickAmounts(totalUsd: number): number[] {
  const totalCents = toCents(totalUsd);
  const amounts = new Set<number>();

  for (const step of USD_BILL_STEPS) {
    const next = (Math.floor(totalCents / (step * 100)) + 1) * step * 100;
    if (next > totalCents) amounts.add(next);
  }

  return [...amounts]
    .sort((a, b) => a - b)
    .slice(0, MAX_QUICK_BUTTONS - 1)
    .map(fromCents);
}

/** Smart higher KHR bill amounts strictly above the total. */
function khrQuickAmounts(totalKhr: number): number[] {
  const amounts = new Set<number>();
  const next10k = (Math.floor(totalKhr / 10000) + 1) * 10000;

  amounts.add(next10k);
  amounts.add(next10k + 10000);

  for (const bill of KHR_BILLS) {
    if (bill > totalKhr) amounts.add(bill);
  }

  return [...amounts].sort((a, b) => a - b).slice(0, MAX_QUICK_BUTTONS - 1);
}

function sanitizeAmount(raw: string, allowDecimal: boolean): string {
  let cleaned = raw.replace(/[^\d.]/g, "");

  if (!allowDecimal) return cleaned.replace(/\./g, "");

  const firstDot = cleaned.indexOf(".");

  if (firstDot !== -1) {
    const whole = cleaned.slice(0, firstDot);
    const decimals = cleaned.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);

    cleaned = `${whole}.${decimals}`;
  }

  return cleaned;
}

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
  const [currency, setCurrency] = useState<Currency>("usd");
  const [tendered, setTendered] = useState("");
  const [numpadOpen, setNumpadOpen] = useState(false);
  const [checkoutShortages, setCheckoutShortages] = useState<StockShortage[]>([]);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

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
  const totalKhr = quote.data?.total_khr ?? 0;
  const exchangeRate = quote.data?.exchange_rate ?? 0;

  const isUsd = currency === "usd";
  const amount = Number.parseFloat(tendered);
  const hasAmount = Number.isFinite(amount) && tendered.trim() !== "";

  const tenderedUsd = hasAmount ? (isUsd ? amount : amount / exchangeRate) : 0;
  const enough = hasAmount && exchangeRate > 0 && toCents(tenderedUsd) >= toCents(total);

  const changeUsd = enough
    ? isUsd
      ? fromCents(toCents(amount) - toCents(total))
      : Math.max(0, amount - totalKhr) / exchangeRate
    : 0;
  const changeKhr = enough
    ? isUsd
      ? changeUsd * exchangeRate
      : Math.max(0, amount - totalKhr)
    : 0;

  const checkout = useMutation({
    mutationFn: (cashTenderedUsd: number) =>
      api<CashCheckoutResult>("orders/checkout/cash", {
        method: "POST",
        body: { items, cash_tendered: cashTenderedUsd },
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

  const quickButtons = useMemo(() => {
    if (isUsd) {
      return [
        { key: "exact", label: "Exact", sublabel: formatUsd(total), amount: total },
        ...usdQuickAmounts(total).map((value) => ({
          key: `usd-${value}`,
          label: formatUsd(value),
          sublabel: null as string | null,
          amount: value,
        })),
      ];
    }

    const exactKhr = Math.ceil(totalKhr / 100) * 100;

    return [
      { key: "exact", label: "Exact", sublabel: formatKhr(exactKhr), amount: exactKhr },
      ...khrQuickAmounts(totalKhr).map((value) => ({
        key: `khr-${value}`,
        label: formatKhr(value),
        sublabel: null as string | null,
        amount: value,
      })),
    ];
  }, [isUsd, total, totalKhr]);

  const closeNumpad = useCallback(() => setNumpadOpen(false), []);

  function changeCurrency(next: Currency) {
    if (next === currency) return;

    // Clear the amount so a KHR number is never submitted as USD.
    setCurrency(next);
    setTendered("");
    setFieldError(null);
    setNumpadOpen(false);
  }

  function pickQuickAmount(value: number) {
    setTendered(isUsd ? String(fromCents(toCents(value))) : String(Math.round(value)));
    setFieldError(null);
  }

  function updateTendered(raw: string) {
    setTendered(sanitizeAmount(raw, isUsd));
    setFieldError(null);
  }

  function submit() {
    setFieldError(null);

    if (!enough) {
      setFieldError("Cash is less than the total due");
      return;
    }

    const cashTenderedUsd = isUsd
      ? amount
      : Number((amount / exchangeRate).toFixed(2));

    const parsed = cashTenderedSchema(total).safeParse({
      cash_tendered: hasAmount ? cashTenderedUsd : undefined,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Invalid amount");
      return;
    }

    checkout.mutate(parsed.data.cash_tendered);
  }

  const shortages = checkoutShortages.length > 0 ? checkoutShortages : (quoteShortages ?? []);
  const blocked = shortages.length > 0;

  const changeDisplay = isUsd
    ? {
        primary: enough ? formatUsd(changeUsd) : "$0.00",
        secondary: enough ? formatKhr(changeKhr) : formatKhr(0),
      }
    : {
        primary: enough ? formatKhr(changeKhr) : formatKhr(0),
        secondary: enough ? formatUsd(changeUsd) : "$0.00",
      };

  const showForm = !quote.isPending && !blocked && !quote.isError;
  const showNumpad = showForm && numpadOpen;
  const rateText = `rate ${(quote.data?.exchange_rate ?? 0).toLocaleString("en-US")}`;
  const totalPrimary = isUsd
    ? formatUsd(quote.data?.total_price ?? 0)
    : formatKhr(quote.data?.total_khr ?? 0);
  const totalSecondary = isUsd
    ? formatKhr(quote.data?.total_khr ?? 0)
    : formatUsd(quote.data?.total_price ?? 0);

  return (
    <Dialog open onOpenChange={(open) => !open && !checkout.isPending && onClose()}>
      <DialogContent className="overflow-visible sm:max-w-md">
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
              <p className="text-4xl font-extrabold tabular-nums">{totalPrimary}</p>
              <p className="mt-1 text-sm tabular-nums text-slate-300">
                {totalSecondary}
                {" \u00b7 "}
                {rateText}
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

            <div
              role="tablist"
              aria-label="Cash currency"
              className="grid grid-cols-2 gap-1 rounded-xl border-2 border-slate-200 bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isUsd}
                onClick={() => changeCurrency("usd")}
                className={
                  isUsd
                    ? "h-12 rounded-lg bg-[#0d253f] text-base font-bold text-[#f8f9fa]"
                    : "h-12 rounded-lg text-base font-bold text-slate-600 hover:bg-white"
                }
              >
                USD ($)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isUsd}
                onClick={() => changeCurrency("khr")}
                className={
                  !isUsd
                    ? "h-12 rounded-lg bg-[#0d253f] text-base font-bold text-[#f8f9fa]"
                    : "h-12 rounded-lg text-base font-bold text-slate-600 hover:bg-white"
                }
              >
                {"KHR (\u17db)"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {quickButtons.map((button) => (
                <Button
                  key={button.key}
                  type="button"
                  variant="outline"
                  onClick={() => pickQuickAmount(button.amount)}
                  className="h-16 flex-col gap-0 border-2 border-slate-300 px-2 text-base font-bold leading-tight"
                >
                  <span className="tabular-nums">{button.label}</span>
                  {button.sublabel ? (
                    <span className="text-xs font-semibold tabular-nums text-slate-500">
                      {button.sublabel}
                    </span>
                  ) : null}
                </Button>
              ))}
            </div>

            <div className="relative space-y-2">
              <label htmlFor="cash-tendered" className="text-sm font-semibold text-slate-900">
                Cash received ({isUsd ? "USD" : "KHR"})
              </label>
              <Input
                ref={inputRef}
                id="cash-tendered"
                type="text"
                inputMode={isUsd ? "decimal" : "numeric"}
                autoComplete="off"
                placeholder={isUsd ? "0.00" : "0"}
                value={tendered}
                onFocus={() => setNumpadOpen(true)}
                onChange={(event) => updateTendered(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setNumpadOpen(false);
                    return;
                  }

                  if (event.key === "Enter") submit();
                }}
                aria-invalid={fieldError ? true : undefined}
                className="h-14 border-2 border-slate-300 text-2xl font-bold tabular-nums"
              />
              {fieldError ? <p className="text-sm font-medium text-red-700">{fieldError}</p> : null}

              {showNumpad ? (
                <div className="absolute inset-x-0 top-full z-50 mt-2 rounded-xl bg-[#0d253f] p-2 shadow-2xl">
                  <TouchNumpad
                    value={tendered}
                    onChange={updateTendered}
                    onDone={closeNumpad}
                    allowDecimal={isUsd}
                    linkedRef={inputRef}
                  />
                </div>
              ) : null}
            </div>

            <div
              className={
                enough
                  ? "flex items-center justify-between gap-3 rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4"
                  : "flex items-center justify-between gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 p-4"
              }
              aria-live="polite"
            >
              <span className="font-semibold text-slate-900">Change due</span>
              <span className="text-right">
                <span className="block text-3xl font-extrabold tabular-nums text-slate-900">
                  {changeDisplay.primary}
                </span>
                <span className="block text-sm font-semibold tabular-nums text-slate-500">
                  {changeDisplay.secondary}
                </span>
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
