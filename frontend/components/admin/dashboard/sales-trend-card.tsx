"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, ErrorBox, SegmentedTabs, inputClass, primaryButton } from "@/components/admin/common";
import { daysBetween, formatShortDate, rangeForDays } from "@/lib/dates";
import { formatUsd, todayInPhnomPenh } from "@/lib/format";
import { salesSeriesQueryOptions, type DateRange } from "@/lib/query/admin";
import type { SalesPoint } from "@/types/admin";

type Preset = "7" | "30" | "90" | "custom";
type ChartType = "line" | "bar";

const PRESETS: { value: Preset; label: string }[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "custom", label: "Custom" },
];

const CHART_TYPES: { value: ChartType; label: string }[] = [
  { value: "line", label: "Line" },
  { value: "bar", label: "Bar" },
];

interface TooltipPayloadItem {
  payload: SalesPoint;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayloadItem[] }) {
  const point = payload?.[0]?.payload;

  if (!active || !point) return null;

  return (
    <div className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-[#0d253f]">{formatShortDate(point.date)}</p>
      <p className="tabular-nums text-[#0096c7]">Revenue: {formatUsd(point.revenue)}</p>
      <p className="tabular-nums text-[#0d253f]">Orders: {point.orders}</p>
    </div>
  );
}

export function SalesTrendCard() {
  const [chartType, setChartType] = useState<ChartType>("line");
  const [preset, setPreset] = useState<Preset>("30");
  const [range, setRange] = useState<DateRange>(() => rangeForDays(30));
  const [customFrom, setCustomFrom] = useState(range.from);
  const [customTo, setCustomTo] = useState(range.to);
  const [customError, setCustomError] = useState<string | null>(null);

  const series = useQuery(salesSeriesQueryOptions(range));
  const points = series.data?.series ?? [];
  const totalRevenue = points.reduce((sum, point) => sum + point.revenue, 0);
  const totalOrders = points.reduce((sum, point) => sum + point.orders, 0);

  function choosePreset(next: Preset) {
    setPreset(next);

    if (next !== "custom") {
      const nextRange = rangeForDays(Number(next));

      setRange(nextRange);
      setCustomFrom(nextRange.from);
      setCustomTo(nextRange.to);
      setCustomError(null);
    }
  }

  function applyCustom() {
    if (!customFrom || !customTo) return setCustomError("Choose both dates.");
    if (customTo < customFrom) return setCustomError("The end date must be on or after the start date.");
    if (daysBetween(customFrom, customTo) > 365) return setCustomError("The range can be at most 366 days.");

    setCustomError(null);
    setRange({ from: customFrom, to: customTo });
  }

  return (
    <Card
      title="Sales trend"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            label="Chart type"
            value={chartType}
            onChange={setChartType}
            options={CHART_TYPES}
          />
          <SegmentedTabs label="Date range" value={preset} onChange={choosePreset} options={PRESETS} />
        </div>
      }
    >
      {preset === "custom" ? (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold text-slate-800 sm:flex-none">
            From
            <Input
              type="date"
              value={customFrom}
              max={todayInPhnomPenh()}
              onChange={(event) => setCustomFrom(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold text-slate-800 sm:flex-none">
            To
            <Input
              type="date"
              value={customTo}
              max={todayInPhnomPenh()}
              onChange={(event) => setCustomTo(event.target.value)}
              className={inputClass}
            />
          </label>
          <Button type="button" onClick={applyCustom} className={primaryButton}>
            Apply
          </Button>
          {customError ? <p className="text-sm font-medium text-red-700">{customError}</p> : null}
        </div>
      ) : null}

      {series.isError ? (
        <ErrorBox error={series.error} onRetry={() => void series.refetch()} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-6 text-sm text-slate-700">
            {series.isPending ? (
              <>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-6 w-20" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-12" />
                  <Skeleton className="h-6 w-10" />
                </div>
              </>
            ) : (
              <>
                <p>
                  Revenue <strong className="text-lg tabular-nums text-[#0d253f]">{formatUsd(totalRevenue)}</strong>
                </p>
                <p>
                  Orders <strong className="text-lg tabular-nums text-[#0d253f]">{totalOrders}</strong>
                </p>
              </>
            )}
            {series.isFetching && !series.isPending ? (
              <Loader2 className="size-4 animate-spin self-center text-[#0096c7]" aria-label="Loading" />
            ) : null}
          </div>

          <div
            className="h-64 w-full min-w-0 sm:h-72"
            role="img"
            aria-label={`Daily revenue and orders ${chartType} chart`}
          >
            {series.isPending ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0096c7" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#0096c7" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fill: "#334155", fontSize: 12 }}
                    minTickGap={24}
                  />
                  <YAxis
                    yAxisId="revenue"
                    tickFormatter={(value: number) => `$${value}`}
                    tick={{ fill: "#334155", fontSize: 12 }}
                    width={56}
                  />
                  <YAxis
                    yAxisId="orders"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fill: "#334155", fontSize: 12 }}
                    width={32}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  {chartType === "line" ? (
                    <>
                      <Area
                        yAxisId="revenue"
                        type="monotone"
                        dataKey="revenue"
                        stroke="#0096c7"
                        strokeWidth={2.5}
                        fill="url(#revenueFill)"
                        isAnimationActive={false}
                      />
                      <Line
                        yAxisId="orders"
                        type="monotone"
                        dataKey="orders"
                        stroke="#0d253f"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </>
                  ) : (
                    <>
                      <Bar
                        yAxisId="revenue"
                        dataKey="revenue"
                        fill="#0096c7"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                        isAnimationActive={false}
                      />
                      <Bar
                        yAxisId="orders"
                        dataKey="orders"
                        fill="#0d253f"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                        isAnimationActive={false}
                      />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>

          <p className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
            <span>
              <span className="mr-1 inline-block size-2.5 rounded-sm bg-[#0096c7]" aria-hidden />
              Revenue (USD, left axis)
            </span>
            <span>
              <span className="mr-1 inline-block size-2.5 rounded-sm bg-[#0d253f]" aria-hidden />
              Orders (right axis)
            </span>
            <span>Days in Asia/Phnom_Penh time</span>
          </p>
        </>
      )}
    </Card>
  );
}
