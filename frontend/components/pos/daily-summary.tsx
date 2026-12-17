"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Banknote, CalendarDays, Hash, QrCode, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import { errorMessage } from "@/lib/api/errors";
import { formatOrderNumber, formatTime, formatUsd, todayInPhnomPenh } from "@/lib/format";
import { dailySummaryQueryOptions } from "@/lib/query/orders";
import type { Order } from "@/types/order";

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
  const [date, setDate] = useState(initialDate);
  const [receipt, setReceipt] = useState<Order | null>(null);

  const summary = useQuery({ ...dailySummaryQueryOptions(date), refetchInterval: 30_000 });
  const data = summary.data;
  const isToday = date === todayInPhnomPenh();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Shift</h1>
          <p className="text-sm text-slate-600">
            {data ? `${data.cashier.name} Â· ${data.timezone}` : "Your sales for the selected day"}
          </p>
        </div>

        <div className="flex items-end gap-2">
          <label className="space-y-1 text-sm font-semibold text-slate-800">
            <span className="flex items-center gap-1">
              <CalendarDays className="size-4" aria-hidden /> Date
            </span>
            <Input
              type="date"
              value={date}
              max={todayInPhnomPenh()}
              onChange={(event) => event.target.value && setDate(event.target.value)}
              className="h-11 border-2 border-slate-300 bg-white"
            />
          </label>
          {!isToday ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setDate(todayInPhnomPenh())}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Today
            </Button>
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
          <p className="p-8 text-center text-slate-600">No sales for this day yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {(data?.recent_orders ?? []).map((order) => (
              <li key={order.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold tabular-nums text-slate-900">{formatOrderNumber(order.id)}</p>
                  <p className="text-sm text-slate-600">
                    {formatTime(order.paid_at ?? order.created_at)} Â·{" "}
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
