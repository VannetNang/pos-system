"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Banknote,
  Hash,
  Loader2,
  Printer,
  QrCode,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PosSelect, POS_DATE_INPUT_CLASS } from "@/components/pos/pos-select";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { shiftDate } from "@/lib/dates";
import {
  formatDateTime,
  formatKhr,
  formatLongDate,
  formatOrderNumber,
  formatTime,
  formatUsd,
  todayInPhnomPenh,
} from "@/lib/format";
import { dailySummaryQueryOptions, rangeSummaryQueryOptions } from "@/lib/query/orders";
import { DEFAULT_PUBLIC_SETTINGS, publicSettingsQueryOptions } from "@/lib/query/settings";
import { activeShiftQueryOptions } from "@/lib/query/shifts";
import { cn } from "@/lib/utils";
import type { Order } from "@/types/order";
import type { Shift } from "@/types/shift";

type PeriodPreset = "today" | "yesterday" | "last3" | "last7" | "lastMonth" | "lastYear" | "custom";

const PRESETS: { value: PeriodPreset; label: string; days: number | null }[] = [
  { value: "today", label: "Today", days: 1 },
  { value: "yesterday", label: "Yesterday", days: 0 },
  { value: "last3", label: "Last 3 days", days: 3 },
  { value: "last7", label: "Last 7 days", days: 7 },
  { value: "lastMonth", label: "Last month", days: 30 },
  { value: "lastYear", label: "Last year", days: 365 },
  { value: "custom", label: "Custom", days: null },
];

function resolveRange(
  preset: PeriodPreset,
  customFrom: string,
  customTo: string,
  today: string,
): { from: string; to: string; label: string } {
  if (preset === "custom") {
    const a = customFrom || today;
    const b = customTo || today;
    const from = a <= b ? a : b;
    const to = a <= b ? b : a;

    return { from, to, label: "Custom" };
  }

  if (preset === "yesterday") {
    const yesterday = shiftDate(today, -1);

    return { from: yesterday, to: yesterday, label: "Yesterday" };
  }

  const option = PRESETS.find((item) => item.value === preset) ?? PRESETS[0];
  const days = option.days ?? 1;

  return {
    from: shiftDate(today, -(days - 1)),
    to: today,
    label: option.label,
  };
}

function Kpi({
  icon: Icon,
  label,
  value,
  subvalue,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  subvalue?: string;
}) {
  return (
    <div className="rounded-xl border-2 border-slate-200 bg-white p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#0d253f]">{value}</p>
      {subvalue ? (
        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-500">{subvalue}</p>
      ) : null}
    </div>
  );
}

const inputClass =
  "h-11 w-full rounded-lg border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-[#0d253f] outline-none transition-colors focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

function invalidateShiftQueries(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["shift"] }),
    queryClient.invalidateQueries({ queryKey: ["shifts"] }),
    queryClient.invalidateQueries({ queryKey: ["admin"] }),
    queryClient.invalidateQueries({ queryKey: ["daily-summary"] }),
  ]);
}

function StartShiftDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [usd, setUsd] = useState("");
  const [khr, setKhr] = useState("");

  const start = useMutation({
    mutationFn: () =>
      api<{ shift: Shift }>("shifts/open", {
        method: "POST",
        body: {
          opening_cash_usd: Number(usd),
          opening_cash_khr: khr.trim() === "" ? 0 : Number(khr),
        },
      }),
    onSuccess: async () => {
      await invalidateShiftQueries(queryClient);
      toast.success("Shift started. Cash drawer is open.");
      setUsd("");
      setKhr("");
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not start the shift.")),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (usd.trim() === "" || Number.isNaN(Number(usd))) {
      toast.error("Enter the opening cash float in USD.");
      return;
    }
    start.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#0d253f]">Start Shift</DialogTitle>
          <DialogDescription>
            Count the cash in the drawer and enter the opening float.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-[#0d253f]">Opening cash float (USD)</span>
            <input
              autoFocus
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={usd}
              onChange={(event) => setUsd(event.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-[#0d253f]">Opening cash float (KHR, optional)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              value={khr}
              onChange={(event) => setKhr(event.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </label>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={start.isPending}
              className="h-11 bg-[#0096c7] font-semibold text-white hover:bg-[#0077b6]"
            >
              {start.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {start.isPending ? "Starting..." : "Open Shift"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CloseShiftDialog({
  shift,
  onClose,
}: {
  shift: Shift;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [actual, setActual] = useState("");
  const [notes, setNotes] = useState("");

  const close = useMutation({
    mutationFn: () =>
      api<{ shift: Shift }>(`shifts/${shift.id}/close`, {
        method: "POST",
        body: {
          actual_cash_usd: Number(actual),
          notes: notes.trim() || null,
        },
      }),
    onSuccess: async () => {
      await invalidateShiftQueries(queryClient);
      toast.success("Shift closed. Drawer totals are final.");
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not close the shift.")),
  });

  const opening = shift.opening_cash_usd;
  const expected = shift.expected_cash_usd;
  const cashSales = Math.max(0, Math.round((expected - opening) * 100) / 100);
  const parsed = actual.trim() === "" ? null : Number(actual);
  const variance =
    parsed !== null && !Number.isNaN(parsed) ? Math.round((parsed - expected) * 100) / 100 : null;
  const tone = variance === null ? "pending" : variance < 0 ? "short" : variance > 0 ? "over" : "balanced";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (actual.trim() === "" || Number.isNaN(Number(actual))) {
      toast.error("Enter the actual cash counted in USD.");
      return;
    }
    close.mutate();
  }

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#0d253f]">End Shift — Cash Reconciliation</DialogTitle>
          <DialogDescription>
            Count the drawer and enter the actual cash. This closes the shift and locks its totals.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <dl className="divide-y divide-slate-200 rounded-xl border-2 border-slate-200 bg-[#f4f7fa] px-3 text-sm">
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-slate-600">Opening Float</dt>
              <dd className="font-semibold tabular-nums text-[#0d253f]">{formatUsd(opening)}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-slate-600">Cash Sales</dt>
              <dd className="font-semibold tabular-nums text-[#0d253f]">{formatUsd(cashSales)}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="font-bold text-[#0d253f]">Expected Cash in Drawer</dt>
              <dd className="font-extrabold tabular-nums text-[#0096c7]">{formatUsd(expected)}</dd>
            </div>
          </dl>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-[#0d253f]">Actual Cash Counted (USD)</span>
            <input
              autoFocus
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={actual}
              onChange={(event) => setActual(event.target.value)}
              placeholder={expected.toFixed(2)}
              className={inputClass}
              required
            />
          </label>

          <div
            className={cn(
              "flex items-center justify-between rounded-xl border-2 px-3 py-2.5",
              tone === "short" && "border-[#d90429]/40 bg-[#d90429]/5",
              tone === "over" && "border-[#ffd166] bg-[#ffd166]/20",
              tone === "balanced" && "border-[#38b000]/40 bg-[#38b000]/10",
              tone === "pending" && "border-slate-200 bg-slate-50",
            )}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Variance ({tone === "short" ? "Short" : tone === "over" ? "Over" : tone === "balanced" ? "Balanced" : "Live"})
              </p>
              <p
                className={cn(
                  "text-xl font-extrabold tabular-nums",
                  tone === "short" && "text-[#d90429]",
                  tone === "over" && "text-[#946200]",
                  tone === "balanced" && "text-[#38b000]",
                  tone === "pending" && "text-slate-500",
                )}
              >
                {variance === null
                  ? "$0.00"
                  : variance === 0
                    ? formatUsd(0)
                    : `${variance > 0 ? "+" : "\u2212"}${formatUsd(Math.abs(variance))}`}
              </p>
            </div>
            <span className="text-right text-xs text-slate-500">
              Expected
              <br />
              <span className="font-bold tabular-nums text-[#0d253f]">{formatUsd(expected)}</span>
            </span>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-[#0d253f]">Handover Note (optional)</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Notes for the next shift or admin..."
              className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0d253f] outline-none transition-colors focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={close.isPending}
              className="h-11 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]"
            >
              {close.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {close.isPending ? "Closing..." : "Close Shift"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface PrintReportData {
  storeName: string;
  cashierName: string;
  rangeText: string;
  shift: Shift | null;
  totalRevenue: number;
  exchangeRate: number;
  ordersCount: number;
  averageOrder: number;
  cashOrders: number;
  cashRevenue: number;
  khqrOrders: number;
  khqrRevenue: number;
}

function ShiftReportSlip({ report }: { report: PrintReportData }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={cn("flex justify-between gap-2", strong && "receipt-strong font-bold")}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
  const rule = <div className="my-1 border-t border-dashed border-black" />;
  const shift = report.shift;

  return (
    <div className="receipt-root space-y-0.5">
      <p className="receipt-strong text-center text-[1.15em] font-bold">{report.storeName}</p>
      <p className="text-center font-bold">SHIFT Z-REPORT</p>
      {rule}
      {row("Cashier", report.cashierName)}
      {row("Date", report.rangeText)}
      {shift ? (
        <>
          {row("Shift opened", formatDateTime(shift.opened_at))}
          {row("Shift closed", shift.closed_at ? formatDateTime(shift.closed_at) : "Still open")}
        </>
      ) : (
        row("Shift", "No shift on record")
      )}
      {rule}
      {row("Total Sales (USD)", formatUsd(report.totalRevenue), true)}
      {row("Total Sales (KHR)", formatKhr(Math.round(report.totalRevenue * report.exchangeRate)))}
      {row("Orders", String(report.ordersCount))}
      {row("Average order", formatUsd(report.averageOrder))}
      {rule}
      <p className="font-bold">Payment split</p>
      {row(`Cash (${report.cashOrders} orders)`, formatUsd(report.cashRevenue))}
      {row(`Bakong KHQR (${report.khqrOrders} orders)`, formatUsd(report.khqrRevenue))}
      {rule}
      <p className="font-bold">Cash drawer</p>
      {row("Opening Float", shift ? formatUsd(shift.opening_cash_usd) : "-")}
      {row("Expected Cash", shift ? formatUsd(shift.expected_cash_usd) : "-")}
      {row("Actual Cash", shift?.actual_cash_usd !== null && shift ? formatUsd(shift.actual_cash_usd) : "Pending")}
      {row(
        "Variance",
        shift?.variance_usd !== null && shift
          ? shift.variance_usd === 0
            ? formatUsd(0)
            : `${shift.variance_usd > 0 ? "+" : "-"}${formatUsd(Math.abs(shift.variance_usd))}`
          : "-",
        true,
      )}
      {shift && shift.closed_at ? (
        <>
          {rule}
          <p className="font-bold">Handover Note</p>
          <p className="whitespace-pre-wrap">{shift.notes ? shift.notes : "No handover note."}</p>
        </>
      ) : null}
      {rule}
      <p className="text-center">*** End of Z-Report ***</p>
    </div>
  );
}

export function DailySummary({ initialDate }: { initialDate: string }) {
  const today = todayInPhnomPenh();
  const [preset, setPreset] = useState<PeriodPreset>("today");
  const [customFrom, setCustomFrom] = useState(initialDate || today);
  const [customTo, setCustomTo] = useState(initialDate || today);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [printingReport, setPrintingReport] = useState(false);

  const range = resolveRange(preset, customFrom, customTo, today);
  const isSingleDay = range.from === range.to;

  const daySummary = useQuery({
    ...dailySummaryQueryOptions(range.from),
    enabled: isSingleDay,
    refetchInterval: 30_000,
  });
  const rangeSummary = useQuery({
    ...rangeSummaryQueryOptions(range.from, range.to),
    enabled: !isSingleDay,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const summary = isSingleDay ? daySummary : rangeSummary;
  const settings = useQuery(publicSettingsQueryOptions());
  const activeShift = useQuery({
    ...activeShiftQueryOptions(),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!printingReport) return;

    const finish = () => setPrintingReport(false);
    window.addEventListener("afterprint", finish);
    const frame = requestAnimationFrame(() => window.print());

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", finish);
    };
  }, [printingReport]);

  const data = summary.data;
  const loading = summary.isPending;
  const shiftLoading = activeShift.isPending;
  const openShift = activeShift.data?.shift ?? null;
  const reportShift = activeShift.data?.shift ?? activeShift.data?.latest_shift ?? null;
  const exchangeRate = settings.data?.exchange_rate_khr ?? DEFAULT_PUBLIC_SETTINGS.exchange_rate_khr;
  const storeName = settings.data?.store_name ?? DEFAULT_PUBLIC_SETTINGS.store_name;
  const rangeText = isSingleDay
    ? formatLongDate(range.from)
    : `${formatLongDate(range.from)} \u2013 ${formatLongDate(range.to)}`;
  const subtitle = data?.cashier.name
    ? `${data.cashier.name} \u00b7 ${data.timezone}`
    : "Your sales in Asia/Phnom_Penh";

  const report: PrintReportData = {
    storeName,
    cashierName: openShift?.cashier?.name ?? reportShift?.cashier?.name ?? data?.cashier.name ?? "Cashier",
    rangeText,
    shift: reportShift,
    totalRevenue: data?.total_revenue ?? 0,
    exchangeRate,
    ordersCount: data?.orders_count ?? 0,
    averageOrder: data?.average_order_value ?? 0,
    cashOrders: data?.by_method.cash.orders ?? 0,
    cashRevenue: data?.by_method.cash.revenue ?? 0,
    khqrOrders: data?.by_method.khqr.orders ?? 0,
    khqrRevenue: data?.by_method.khqr.revenue ?? 0,
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#0d253f]">My Shift</h1>
            {shiftLoading ? (
              <Skeleton className="h-6 w-36 rounded-full" />
            ) : openShift ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38b000]/15 px-2.5 py-1 text-xs font-bold text-[#1e5c00]">
                <span className="size-2 rounded-full bg-[#38b000]" aria-hidden />
                Shift Open · Started {formatTime(openShift.opened_at)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffd166]/35 px-2.5 py-1 text-xs font-bold text-[#3d2c00]">
                <span className="size-2 rounded-full bg-[#ffd166]" aria-hidden />
                No Open Shift
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600">{subtitle}</p>
          <p className="mt-0.5 text-sm font-medium text-slate-600">
            {"Showing: "}
            {range.label} ({rangeText})
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={loading || shiftLoading}
            onClick={() => setPrintingReport(true)}
            className="h-11 border-2 border-[#0d253f] bg-white font-semibold text-[#0d253f] hover:bg-[#4cc9f0]/15"
          >
            <Printer className="size-4 text-[#0096c7]" aria-hidden /> Print Shift Report
          </Button>

          {!shiftLoading && openShift === null ? (
            <Button
              type="button"
              onClick={() => setStartOpen(true)}
              className="h-11 bg-[#0096c7] font-semibold text-white hover:bg-[#0077b6]"
            >
              Start Shift
            </Button>
          ) : null}

          {!shiftLoading && openShift ? (
            <Button
              type="button"
              onClick={() => setCloseOpen(true)}
              className="h-11 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]"
            >
              End Shift
            </Button>
          ) : null}

          <PosSelect
            aria-label="Date range"
            value={preset}
            onChange={(event) => setPreset(event.target.value as PeriodPreset)}
            className="w-44 shrink-0"
          >
            {PRESETS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </PosSelect>

          {preset === "custom" ? (
            <div className="flex shrink-0 flex-nowrap items-center gap-2">
              <input
                type="date"
                aria-label="From date"
                value={customFrom}
                max={today}
                onChange={(event) => event.target.value && setCustomFrom(event.target.value)}
                className={cn(POS_DATE_INPUT_CLASS, "w-[138px] shrink-0")}
              />
              <span className="text-sm font-semibold text-slate-500" aria-hidden>
                {"\u2013"}
              </span>
              <input
                type="date"
                aria-label="To date"
                value={customTo}
                max={today}
                onChange={(event) => event.target.value && setCustomTo(event.target.value)}
                className={cn(POS_DATE_INPUT_CLASS, "w-[138px] shrink-0")}
              />
            </div>
          ) : null}
        </div>
      </div>

      {summary.isError ? (
        <div role="alert" className="flex items-center gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-950">
          <AlertCircle className="size-5 shrink-0" aria-hidden />
          <p className="flex-1 text-sm">{errorMessage(summary.error)}</p>
          <Button onClick={() => void summary.refetch()} className="h-10 bg-slate-900 text-white">
            Retry
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3" aria-busy={loading}>
        {loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-xl border-2 border-slate-200 bg-white p-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-8 w-32" />
            </div>
          ))
        ) : (
          <>
            <Kpi
              icon={TrendingUp}
              label="Total sales"
              value={formatUsd(data?.total_revenue ?? 0)}
              subvalue={formatKhr(Math.round((data?.total_revenue ?? 0) * exchangeRate))}
            />
            <Kpi icon={Hash} label="Orders" value={String(data?.orders_count ?? 0)} />
            <Kpi icon={TrendingUp} label="Average order" value={formatUsd(data?.average_order_value ?? 0)} />
          </>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2" aria-busy={loading}>
        {loading ? (
          Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="rounded-xl border-2 border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
              </div>
            </div>
          ))
        ) : (
          <>
            <div className="flex items-center justify-between rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4">
              <div className="flex items-center gap-3">
                <Banknote className="size-8 text-emerald-700" aria-hidden />
                <div>
                  <p className="font-bold text-emerald-950">Cash</p>
                  <p className="text-sm tabular-nums text-emerald-900">{data?.by_method.cash.orders ?? 0} orders</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold tabular-nums text-emerald-950">
                  {formatUsd(data?.by_method.cash.revenue ?? 0)}
                </p>
                <p className="text-xs font-semibold tabular-nums text-slate-600">
                  {formatKhr(Math.round((data?.by_method.cash.revenue ?? 0) * exchangeRate))}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border-2 border-red-600 bg-red-50 p-4">
              <div className="flex items-center gap-3">
                <QrCode className="size-8 text-red-700" aria-hidden />
                <div>
                  <p className="font-bold text-red-950">Bakong KHQR</p>
                  <p className="text-sm tabular-nums text-red-900">{data?.by_method.khqr.orders ?? 0} orders</p>
                </div>
              </div>
              <p className="text-2xl font-extrabold tabular-nums text-red-950">
                {formatUsd(data?.by_method.khqr.revenue ?? 0)}
              </p>
            </div>
          </>
        )}
      </div>

      <section className="overflow-hidden rounded-xl border-2 border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-200 px-4 py-3">
          <h2 className="font-bold text-[#0d253f]">Recent transactions</h2>
          <Link
            href="/pos/orders"
            className="text-sm font-semibold text-[#0096c7] transition-colors hover:text-[#0077b6] hover:underline"
          >
            View all in Order History →{" "}
            <span className="sr-only">Recent transactions</span>
          </Link>
        </div>

        {loading ? (
          <ul className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading recent transactions">
            {Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3.5 w-32" />
                </div>
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-10 w-20 rounded-lg" />
              </li>
            ))}
          </ul>
        ) : data && data.recent_orders.length === 0 ? (
          <p className="p-8 text-center text-slate-600">No sales for this period yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {(data?.recent_orders ?? []).map((order) => (
              <li key={order.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold tabular-nums text-slate-900">{formatOrderNumber(order.id)}</p>
                  <p className="text-sm text-slate-600">
                    {formatTime(order.paid_at ?? order.created_at)} {"\u00b7"}{" "}
                    {order.payment_method === "cash" ? "Cash" : "KHQR"}
                  </p>
                </div>
                <p className="text-lg font-bold tabular-nums text-slate-900">{formatUsd(order.total_price)}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReceipt(order)}
                  className="h-10 border-2 border-slate-300 font-semibold"
                >
                  Receipt
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />

      <StartShiftDialog open={startOpen} onClose={() => setStartOpen(false)} />
      {closeOpen && openShift ? (
        <CloseShiftDialog key={openShift.id} shift={openShift} onClose={() => setCloseOpen(false)} />
      ) : null}

      {printingReport && typeof document !== "undefined"
        ? createPortal(
            <div id="receipt-print" data-format="thermal" className="hidden print:block">
              <style>{"@page { size: 80mm 297mm; margin: 0; }"}</style>
              <ShiftReportSlip report={report} />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
