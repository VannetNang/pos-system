"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, CheckCircle2, Loader2, QrCode, RefreshCw, TimerOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage, paidOrderFromError, stockShortages } from "@/lib/api/errors";
import { formatCountdown, formatKhr, formatOrderNumber, formatUsd } from "@/lib/format";
import { toCents } from "@/lib/money";
import { selectCheckoutItems, selectTotals, useCartStore } from "@/stores/cart-store";
import type { CancelQrResult, Order, OrderResult, QrCheckoutResult } from "@/types/order";

type Phase = "creating" | "ready" | "paid" | "expired" | "error";

const POLL_MS = 3000;

interface KhqrCheckoutModalProps {
  onClose: () => void;
  onPaid: (order: Order) => void;
}

export function KhqrCheckoutModal({ onClose, onPaid }: KhqrCheckoutModalProps) {
  const lines = useCartStore((state) => state.lines);
  const applyShortages = useCartStore((state) => state.applyShortages);
  const clear = useCartStore((state) => state.clear);
  const queryClient = useQueryClient();

  const [items] = useState(() => selectCheckoutItems(lines));
  const [previewTotal] = useState(() => selectTotals(lines).total);
  const [phase, setPhase] = useState<Phase>("creating");
  const [result, setResult] = useState<QrCheckoutResult | null>(null);
  const [failure, setFailure] = useState<{ title: string; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const settled = useRef(false);

  const finishPaid = useCallback(
    (order: Order) => {
      if (settled.current) return;

      settled.current = true;
      setPhase("paid");
      clear();
      onPaid(order);
    },
    [clear, onPaid],
  );

  const create = useMutation({
    mutationFn: () =>
      api<QrCheckoutResult>("orders/checkout/qr", { method: "POST", body: { items } }),
    onSuccess: (data) => {
      settled.current = false;
      setResult(data);
      setNow(Date.now());
      setPhase("ready");
    },
    onError: (error) => {
      const found = stockShortages(error);

      if (found) {
        applyShortages(found);
        // Refresh the menu so the updated stock badges show immediately.
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        setFailure({
          title: "Not enough stock",
          text: `${found
            .map((s) => `${s.product_name} (only ${s.available} left)`)
            .join(", ")}. The cart was adjusted, please review the order.`,
        });
      } else if (error instanceof ApiError && error.code === "KHQR_UNAVAILABLE") {
        setFailure({
          title: "Bakong is unavailable",
          text: "Could not generate a KHQR code right now. Try again, or take cash.",
        });
      } else {
        setFailure({ title: "Could not start payment", text: errorMessage(error) });
      }

      setPhase("error");
    },
  });

  const start = create.mutate;
  const startedRef = useRef(false);

  // Start once on open (the ref also guards React StrictMode's double effect in dev).
  useEffect(() => {
    if (startedRef.current) return;

    startedRef.current = true;
    start();
  }, [start]);

  const generateNew = useCallback(() => {
    setResult(null);
    setFailure(null);
    setPhase("creating");
    start();
  }, [start]);

  // Poll the order every 3s while the QR is on screen. The server settles it with Bakong.
  // The reaction to the answer lives in queryFn (an async callback), not in an effect.
  const orderId = result?.order.id ?? 0;
  useQuery({
    queryKey: ["order-poll", orderId],
    queryFn: async ({ signal }) => {
      const { order } = await api<OrderResult>(`orders/${orderId}`, { signal });

      if (order.status === "completed") finishPaid(order);
      else if (order.status === "cancelled" && !settled.current) setPhase("expired");

      return order;
    },
    enabled: phase === "ready" && orderId > 0,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  const cancel = useMutation({
    mutationFn: (id: number) =>
      api<CancelQrResult>("orders/checkout/qr/cancel", { method: "POST", body: { order_id: id } }),
    onSuccess: () => {
      onClose();
    },
    onError: (error) => {
      const paid = paidOrderFromError(error);

      if (paid) {
        finishPaid(paid);
        return;
      }

      toast.error(errorMessage(error, "Could not cancel the payment."));
    },
  });

  // Countdown from expires_at.
  useEffect(() => {
    if (phase !== "ready") return;

    const timer = setInterval(() => setNow(Date.now()), 1000);

    return () => clearInterval(timer);
  }, [phase]);

  const remainingSeconds = result
    ? Math.max(0, Math.ceil((new Date(result.expires_at).getTime() - now) / 1000))
    : 0;

  // At 0:00 cancel on the server. If the customer paid at the last second, the
  // server answers 409 ALREADY_PAID and we go straight to the receipt.
  const expiredHandled = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== "ready" || !result || remainingSeconds > 0) return;
    if (expiredHandled.current === result.order.id) return;

    expiredHandled.current = result.order.id;

    api<CancelQrResult>("orders/checkout/qr/cancel", {
      method: "POST",
      body: { order_id: result.order.id },
    })
      .then(() => setPhase("expired"))
      .catch((error: unknown) => {
        const paid = paidOrderFromError(error);

        if (paid) finishPaid(paid);
        else setPhase("expired");
      });
  }, [phase, remainingSeconds, result, finishPaid]);

  function requestClose() {
    if (phase === "ready" && result) {
      cancel.mutate(result.order.id);
      return;
    }

    if (phase !== "creating" && phase !== "paid") onClose();
  }

  const urgent = remainingSeconds <= 30;

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <QrCode className="size-5 text-red-700" aria-hidden /> Bakong KHQR
          </DialogTitle>
          <DialogDescription>Ask the customer to scan with any Bakong-enabled banking app.</DialogDescription>
        </DialogHeader>

        {phase === "creating" ? (
          <div className="flex flex-col items-center gap-3 p-10 text-slate-700">
            <Loader2 className="size-8 animate-spin" aria-hidden />
            <p className="font-semibold">Generating QR code...</p>
          </div>
        ) : null}

        {phase === "ready" && result ? (
          <div className="space-y-4">
            {toCents(result.order.total_price) !== toCents(previewTotal) ? (
              <div role="status" className="rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-sm font-medium text-amber-950">
                Prices changed since you built this order. This QR is for the current total (was {formatUsd(previewTotal)}).
              </div>
            ) : null}

            <div className="mx-auto w-fit rounded-2xl border-2 border-slate-900 bg-white p-4">
              <QRCodeSVG value={result.qr} size={248} level="M" marginSize={1} title="Bakong KHQR payment code" />
            </div>

            <div className="text-center">
              <p className="text-4xl font-extrabold tabular-nums text-slate-900">
                {formatKhr(result.amount_khr)}
              </p>
              <p className="text-sm tabular-nums text-slate-600">
                {formatUsd(result.order.total_price)} {"\u00b7"} order {formatOrderNumber(result.order.id)}
              </p>
            </div>

            <div
              role="timer"
              aria-live="off"
              className={
                urgent
                  ? "flex items-center justify-between rounded-xl border-2 border-red-600 bg-red-50 px-4 py-3 text-red-900"
                  : "flex items-center justify-between rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
              }
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Waiting for payment
              </span>
              <span className="text-2xl font-extrabold tabular-nums">{formatCountdown(remainingSeconds)}</span>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate(result.order.id)}
              className="h-12 w-full border-2 border-slate-300 font-semibold"
            >
              {cancel.isPending ? "Cancelling..." : "Cancel Payment"}
            </Button>
          </div>
        ) : null}

        {phase === "paid" ? (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <CheckCircle2 className="size-14 text-emerald-600" aria-hidden />
            <p className="text-xl font-bold text-slate-900">Payment received</p>
          </div>
        ) : null}

        {phase === "expired" ? (
          <div className="flex flex-col items-center gap-4 p-6 text-center">
            <TimerOff className="size-12 text-amber-600" aria-hidden />
            <div>
              <p className="text-xl font-bold text-slate-900">QR code expired</p>
              <p className="text-sm text-slate-600">No payment was received. The cart is kept.</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={onClose} className="h-12 border-2 border-slate-300 font-semibold">
                Back to order
              </Button>
              <Button type="button" onClick={generateNew} className="h-12 bg-slate-900 font-semibold text-white hover:bg-slate-800">
                <RefreshCw className="size-4" aria-hidden /> Generate New QR
              </Button>
            </div>
          </div>
        ) : null}

        {phase === "error" && failure ? (
          <div role="alert" className="space-y-4 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-950">
            <p className="flex items-center gap-2 font-semibold">
              <AlertCircle className="size-5" aria-hidden /> {failure.title}
            </p>
            <p className="text-sm">{failure.text}</p>
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={onClose} className="h-12 border-2 border-slate-300 font-semibold">
                Back to order
              </Button>
              <Button type="button" onClick={generateNew} className="h-12 bg-slate-900 font-semibold text-white hover:bg-slate-800">
                <RefreshCw className="size-4" aria-hidden /> Try again
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
