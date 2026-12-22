"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBox } from "@/components/admin/common";
import { formatUsd } from "@/lib/format";
import { insightsQueryOptions } from "@/lib/query/admin";
import type { TopPeriod } from "@/types/admin";
import type { HourSalesPoint } from "@/types/admin";

const PERIOD_LABELS: Record<TopPeriod, string> = {
  day: "Today",
  week: "This Week",
  month: "This Month",
  all: "All Time",
};

const CATEGORY_COLORS = ["#0d253f", "#0096c7", "#4cc9f0", "#0077b6", "#16385c"];

function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function CardShell({
  title,
  subtitle,
  loading,
  children,
}: {
  title: string;
  subtitle: string;
  loading?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="flex h-full min-w-0 flex-col rounded-xl border-2 border-slate-200 bg-white">
      <div className="border-b-2 border-slate-200 px-4 py-3">
        <h3 className="font-bold text-[#0d253f]">{title}</h3>
        <p className="text-xs text-slate-600">{subtitle}</p>
      </div>
      <div className="flex flex-1 flex-col p-4" aria-busy={loading}>
        {children}
      </div>
    </section>
  );
}

function InsightsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading insights">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="rounded-xl border-2 border-slate-200 bg-white">
          <div className="space-y-1.5 border-b-2 border-slate-200 px-4 py-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="space-y-3 p-4">
            {index === 1 ? (
              <Skeleton className="h-44 w-full rounded-lg" />
            ) : (
              Array.from({ length: 4 }).map((__, row) => (
                <div key={row} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                  <Skeleton className="h-2.5 w-full rounded-full" />
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function HourTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: HourSalesPoint }[];
}) {
  const point = payload?.[0]?.payload;

  if (!active || !point) return null;

  return (
    <div className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-[#0d253f]">{point.hour}:00</p>
      <p className="tabular-nums text-[#0096c7]">Revenue: {formatUsd(point.revenue)}</p>
      <p className="tabular-nums text-[#0d253f]">
        Orders: {point.orders}
      </p>
    </div>
  );
}

export function InsightsRow({ period }: { period: TopPeriod }) {
  const insights = useQuery(insightsQueryOptions(period));
  const loading = insights.isPending || insights.isFetching;
  const data = insights.data;
  const rangeLabel = PERIOD_LABELS[period];

  const cash = data?.payment_split.cash ?? { orders: 0, revenue: 0 };
  const khqr = data?.payment_split.khqr ?? { orders: 0, revenue: 0 };
  const paymentTotal = cash.revenue + khqr.revenue;
  const cashShare = percent(cash.revenue, paymentTotal);
  const khqrShare = paymentTotal > 0 ? 100 - cashShare : 0;

  const hourRows = data?.sales_by_hour ?? [];
  const peakHour = hourRows.reduce<HourSalesPoint | null>(
    (best, point) => (point.revenue > (best?.revenue ?? 0) ? point : best),
    null,
  );

  const categoryRows = data?.category_share ?? [];
  const categoryTotal = categoryRows.reduce((sum, row) => sum + row.revenue, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#0d253f]">Insights</h2>
          <p className="text-xs text-slate-600">
            Synced to the Sales KPI range: {rangeLabel}
          </p>
        </div>
      </div>

      {insights.isError ? (
        <ErrorBox error={insights.error} onRetry={() => void insights.refetch()} />
      ) : loading || !data ? (
        <InsightsSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <CardShell title="Payment split" subtitle={`Cash vs Bakong KHQR · ${rangeLabel}`}>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              {paymentTotal > 0 ? (
                <>
                  <div className="h-full bg-[#0d253f]" style={{ width: `${cashShare}%` }} />
                  <div className="h-full bg-[#4cc9f0]" style={{ width: `${khqrShare}%` }} />
                </>
              ) : null}
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-semibold text-[#0d253f]">
                    <span className="size-2.5 rounded-sm bg-[#0d253f]" aria-hidden /> Cash
                  </span>
                  <span className="font-bold tabular-nums text-[#0d253f]">
                    {formatUsd(cash.revenue)}{" "}
                    <span className="text-xs font-semibold text-slate-600">({cashShare}%)</span>
                  </span>
                </div>
                <p className="mt-0.5 text-xs tabular-nums text-slate-600">
                  {cash.orders} {cash.orders === 1 ? "order" : "orders"}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-semibold text-[#0d253f]">
                    <span className="size-2.5 rounded-sm bg-[#4cc9f0]" aria-hidden /> Bakong KHQR
                  </span>
                  <span className="font-bold tabular-nums text-[#0d253f]">
                    {formatUsd(khqr.revenue)}{" "}
                    <span className="text-xs font-semibold text-slate-600">({khqrShare}%)</span>
                  </span>
                </div>
                <p className="mt-0.5 text-xs tabular-nums text-slate-600">
                  {khqr.orders} {khqr.orders === 1 ? "order" : "orders"}
                </p>
              </div>
            </div>

            <p className="mt-auto pt-4 text-xs tabular-nums text-slate-600">
              Total: <strong className="text-[#0d253f]">{formatUsd(paymentTotal)}</strong>
            </p>
          </CardShell>

          <CardShell title="Sales by hour" subtitle={`Asia/Phnom_Penh · ${rangeLabel}`}>
            <div className="h-48 w-full min-w-0" role="img" aria-label="Revenue by hour of day">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourRows} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
                  <XAxis
                    dataKey="hour"
                    interval={2}
                    tick={{ fill: "#334155", fontSize: 10 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickFormatter={(value: number) => `$${value}`}
                    tick={{ fill: "#334155", fontSize: 10 }}
                    width={44}
                  />
                  <Tooltip content={<HourTooltip />} cursor={{ fill: "#f4f7fa" }} />
                  <Bar dataKey="revenue" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                    {hourRows.map((point) => (
                      <Cell
                        key={point.hour}
                        fill={
                          peakHour && point.hour === peakHour.hour && point.revenue > 0
                            ? "#0d253f"
                            : "#0096c7"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-auto pt-3 text-xs text-slate-600">
              {peakHour && peakHour.revenue > 0 ? (
                <>
                  Peak hour:{" "}
                  <strong className="text-[#0d253f]">{peakHour.hour}:00</strong> ·{" "}
                  {formatUsd(peakHour.revenue)} · {peakHour.orders}{" "}
                  {peakHour.orders === 1 ? "order" : "orders"}
                </>
              ) : (
                "No sales in this range yet."
              )}
            </p>
          </CardShell>

          <CardShell title="Category revenue share" subtitle={`Completed sales · ${rangeLabel}`}>
            <div className="space-y-3">
              {categoryRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-600">No categories yet.</p>
              ) : (
                categoryRows.map((row, index) => {
                  const share = percent(row.revenue, categoryTotal);

                  return (
                    <div key={row.category_id ?? "none"}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-semibold text-[#0d253f]">{row.name}</span>
                        <span className="shrink-0 font-bold tabular-nums text-[#0d253f]">
                          {formatUsd(row.revenue)}{" "}
                          <span className="text-xs font-semibold text-slate-600">({share}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${share}%`,
                            backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <p className="mt-auto pt-4 text-xs tabular-nums text-slate-600">
              Total: <strong className="text-[#0d253f]">{formatUsd(categoryTotal)}</strong>
            </p>
          </CardShell>
        </div>
      )}
    </div>
  );
}
