"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertCircle, Banknote, Hash, QrCode, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PosSelect, POS_DATE_INPUT_CLASS } from "@/components/pos/pos-select";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import { errorMessage } from "@/lib/api/errors";
import { shiftDate } from "@/lib/dates";
import {
  formatLongDate,
  formatOrderNumber,
  formatTime,
  formatUsd,
  todayInPhnomPenh,
} from "@/lib/format";
import { dailySummaryQueryOptions, rangeSummaryQueryOptions } from "@/lib/query/orders";
import { cn } from "@/lib/utils";
import type { Order } from "@/types/order";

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

/** The selected preset as an inclusive Y-m-d range in the business timezone. */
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
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border-2 border-slate-200 bg-white p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900">{value}</p>
    </div>
  );
}

export function DailySummary({ initialDate }: { initialDate: string }) {
  const today = todayInPhnomPenh();
  const [preset, setPreset] = useState<PeriodPreset>("today");
  const [customFrom, setCustomFrom] = useState(initialDate || today);
  const [customTo, setCustomTo] = useState(initialDate || today);
  const [receipt, setReceipt] = useState<Order | null>(null);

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

  const data = summary.data;
  const rangeText = isSingleDay
    ? formatLongDate(range.from)
    : `${formatLongDate(range.from)} \u2013 ${formatLongDate(range.to)}`;
  const subtitle = data?.cashier.name
    ? `${data.cashier.name} \u00b7 ${data.timezone}`
    : "Your sales in Asia/Phnom_Penh";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3 md:flex-nowrap">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-slate-900">My Shift</h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
          <p className="mt-0.5 text-sm font-medium text-slate-600">
            {"Showing: "}
            {range.label} ({rangeText})
          </p>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-2">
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

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi icon={TrendingUp} label="Total sales" value={data ? formatUsd(data.total_revenue) : "-"} />
        <Kpi icon={Hash} label="Orders" value={data ? String(data.orders_count) : "-"} />
        <Kpi icon={TrendingUp} label="Average order" value={data ? formatUsd(data.average_order_value) : "-"} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4">
          <div className="flex items-center gap-3">
            <Banknote className="size-8 text-emerald-700" aria-hidden />
            <div>
              <p className="font-bold text-emerald-950">Cash</p>
              <p className="text-sm tabular-nums text-emerald-900">{data?.by_method.cash.orders ?? 0} orders</p>
            </div>
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-emerald-950">
            {formatUsd(data?.by_method.cash.revenue ?? 0)}
          </p>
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
      </div>

      <section className="overflow-hidden rounded-xl border-2 border-slate-200 bg-white">
        <h2 className="border-b-2 border-slate-200 px-4 py-3 font-bold text-slate-900">Recent transactions</h2>

        {data && data.recent_orders.length === 0 ? (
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
    </div>
  );
}
