"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, ShieldCheck, UserRound, Users } from "lucide-react";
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
import { ErrorBox, SegmentedTabs } from "@/components/admin/common";
import { formatUsd } from "@/lib/format";
import { staffPerformanceQueryOptions } from "@/lib/query/admin";
import { cn } from "@/lib/utils";
import type {
  StaffPerformanceData,
  StaffPerformanceEntry,
  StaffPerformanceRange,
} from "@/types/admin";

type Metric = "revenue" | "orders";

const METRICS: { value: Metric; label: string }[] = [
  { value: "revenue", label: "Revenue" },
  { value: "orders", label: "Orders" },
];

const RANGES: { value: StaffPerformanceRange; label: string }[] = [
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All Time" },
];

const RANGE_LABELS: Record<StaffPerformanceRange, string> = {
  week: "This week",
  month: "This month",
  all: "All time",
};

function KpiCard({
  icon: Icon,
  label,
  loading,
  children,
}: {
  icon: typeof Users;
  label: string;
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="h-full rounded-xl border-2 border-slate-200 bg-white p-4"
      aria-busy={loading}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Icon className="size-4 text-[#0096c7]" aria-hidden /> {label}
      </p>
      {loading ? (
        <div className="space-y-2 pt-1">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: StaffPerformanceEntry }[];
}) {
  const entry = payload?.[0]?.payload;

  if (!active || !entry) return null;

  return (
    <div className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-[#0d253f]">{entry.name}</p>
      <p className="tabular-nums text-[#0096c7]">Revenue: {formatUsd(entry.revenue)}</p>
      <p className="tabular-nums text-[#0d253f]">Orders: {entry.orders}</p>
    </div>
  );
}

function PerformanceChart({
  data,
  metric,
  range,
  topId,
}: {
  data: StaffPerformanceData;
  metric: Metric;
  range: StaffPerformanceRange;
  topId: number | null;
}) {
  const chartData = useMemo(
    () => [...data.staff].sort((a, b) => b[metric] - a[metric]),
    [data.staff, metric],
  );

  if (chartData.length === 0) {
    return (
      <p className="py-16 text-center text-sm text-slate-600">No staff accounts yet.</p>
    );
  }

  return (
    <>
      <div className="h-64 w-full min-w-0 sm:h-72" role="img" aria-label="Staff performance bar chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
            <XAxis
              dataKey="name"
              interval="preserveStartEnd"
              minTickGap={8}
              tickFormatter={(value: string) =>
                value.length > 10 ? `${value.slice(0, 9)}\u2026` : value
              }
              tick={{ fill: "#334155", fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tickFormatter={(value: number) =>
                metric === "revenue" ? `$${value}` : String(value)
              }
              tick={{ fill: "#334155", fontSize: 12 }}
              width={56}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "#f4f7fa" }} />
            <Bar dataKey={metric} radius={[6, 6, 0, 0]} maxBarSize={64}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.user_id}
                  fill={entry.user_id === topId ? "#0d253f" : "#0096c7"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-[#0d253f]" aria-hidden />
          Top performer
        </span>
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-[#0096c7]" aria-hidden />
          Staff member
        </span>
        <span>
          Completed orders {"\u00b7"} {RANGE_LABELS[range]}
        </span>
      </p>
    </>
  );
}

export function StaffPerformance() {
  const [metric, setMetric] = useState<Metric>("revenue");
  const [range, setRange] = useState<StaffPerformanceRange>("month");
  const performance = useQuery(staffPerformanceQueryOptions(range));
  const loading = performance.isPending || performance.isFetching;
  const data = performance.data;

  const top = useMemo(() => {
    if (!data) return null;

    return data.staff.reduce<StaffPerformanceEntry | null>(
      (best, entry) => (entry.revenue > (best?.revenue ?? 0) ? entry : best),
      null,
    );
  }, [data]);

  const counts = data?.counts;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={Users} label="Total Staff" loading={loading}>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">
            {counts?.total ?? 0}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            {counts?.active ?? 0} active
          </p>
        </KpiCard>

        <KpiCard icon={UserRound} label="Cashiers" loading={loading}>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">
            {counts?.cashiers ?? 0}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-600">Cashier accounts</p>
        </KpiCard>

        <KpiCard icon={ShieldCheck} label="Admins" loading={loading}>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">
            {counts?.admins ?? 0}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-600">Admin accounts</p>
        </KpiCard>

        <KpiCard icon={Award} label="Top Performer" loading={loading}>
          {top ? (
            <>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="truncate text-xl font-extrabold text-[#0d253f]">{top.name}</p>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-bold text-[#0d253f]",
                    "bg-[#ffd166]/40",
                  )}
                >
                  #1 {RANGE_LABELS[range]}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold tabular-nums text-slate-600">
                {formatUsd(top.revenue)} revenue
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-xl font-extrabold text-[#0d253f]">No sales yet</p>
              <p className="mt-1 text-xs font-semibold text-slate-600">
                In {RANGE_LABELS[range].toLowerCase()}
              </p>
            </>
          )}
        </KpiCard>
      </div>

      <section className="min-w-0 rounded-xl border-2 border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-bold text-[#0d253f]">Staff performance</h2>
            <p className="text-xs text-slate-600">Completed orders by staff member.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              label="Staff performance metric"
              value={metric}
              onChange={setMetric}
              options={METRICS}
            />
            <SegmentedTabs
              label="Staff performance time range"
              value={range}
              onChange={setRange}
              options={RANGES}
            />
          </div>
        </div>

        <div className="p-4" aria-busy={loading}>
          {performance.isError ? (
            <ErrorBox error={performance.error} onRetry={() => void performance.refetch()} />
          ) : loading || !data ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading staff performance">
              <div className="flex h-72 items-end gap-4 px-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton
                    key={index}
                    className="w-full rounded-t-md rounded-b-none"
                    style={{ height: `${30 + ((index * 17) % 55)}%` }}
                  />
                ))}
              </div>
              <div className="flex gap-4">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-36" />
              </div>
            </div>
          ) : (
            <PerformanceChart
              data={data}
              metric={metric}
              range={range}
              topId={top?.user_id ?? null}
            />
          )}
        </div>
      </section>
    </div>
  );
}
