"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, DollarSign, Hash, Receipt, Users, Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, ErrorBox, SegmentedTabs } from "@/components/admin/common";
import { formatUsd } from "@/lib/format";
import { summaryQueryOptions } from "@/lib/query/admin";
import { cn } from "@/lib/utils";

export type KpiPeriod = "day" | "week" | "month" | "all";

const PERIODS: { value: KpiPeriod; label: string }[] = [
  { value: "day", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All Time" },
];

const COMPARISON_LABELS: Record<Exclude<KpiPeriod, "all">, string> = {
  day: "vs yesterday",
  week: "vs last week",
  month: "vs last month",
};

type Delta = { text: string; tone: "up" | "down" | "flat" };

function deltaFor(current: number, previous: number | undefined, label: string): Delta | undefined {
  if (previous === undefined) return undefined;

  if (previous === 0) {
    return current === 0
      ? { text: `0% ${label}`, tone: "flat" }
      : { text: `New ${label}`, tone: "up" };
  }

  const pct = Math.round(((current - previous) / previous) * 100);

  return {
    text: `${pct > 0 ? "+" : ""}${pct}% ${label}`,
    tone: pct > 0 ? "up" : pct < 0 ? "down" : "flat",
  };
}

function DeltaPill({ delta }: { delta: Delta }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
        delta.tone === "up" && "bg-[#38b000]/15 text-[#1e5c00]",
        delta.tone === "down" && "bg-[#d90429]/12 text-[#a3001f]",
        delta.tone === "flat" && "bg-slate-100 text-slate-600",
      )}
    >
      {delta.text}
    </span>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  tone = "default",
  href,
  onClick,
  hint,
  delta,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  tone?: "default" | "warning";
  href?: string;
  onClick?: () => void;
  hint?: string;
  delta?: Delta;
}) {
  const body = (
    <div
      className={cn(
        "h-full w-full rounded-xl border-2 p-4 transition-colors",
        tone === "warning"
          ? "border-[#ffd166] bg-[#ffd166]/20 hover:bg-[#ffd166]/30"
          : "border-slate-200 bg-white hover:border-[#4cc9f0]",
      )}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Icon className="size-4 text-[#0096c7]" aria-hidden /> {label}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <p className="text-3xl font-extrabold tabular-nums text-[#0d253f]">{value}</p>
        {delta ? <DeltaPill delta={delta} /> : null}
      </div>
      {hint ? <p className="mt-1 text-xs text-slate-600">{hint}</p> : null}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4cc9f0]"
      >
        {body}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="block w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#4cc9f0]"
      >
        {body}
      </button>
    );
  }

  return body;
}

function TileSkeleton({ hint = false, delta = false }: { hint?: boolean; delta?: boolean }) {
  return (
    <div className="h-full rounded-xl border-2 border-slate-200 bg-white p-4">
      <Skeleton className="h-5 w-24" />
      <div className="mt-2 flex items-center gap-2">
        <Skeleton className="h-9 w-32" />
        {delta ? <Skeleton className="h-5 w-24 rounded-full" /> : null}
      </div>
      {hint ? <Skeleton className="mt-2 h-3 w-28" /> : null}
    </div>
  );
}

export function KpiSection({
  period,
  onPeriodChange,
}: {
  period: KpiPeriod;
  onPeriodChange: (period: KpiPeriod) => void;
}) {
  const summary = useQuery(summaryQueryOptions());
  const data = summary.data;
  const loading = summary.isPending || summary.isFetching;

  const stats = data
    ? period === "all"
      ? {
          revenue: data.totals.revenue,
          orders: data.totals.orders,
          average:
            data.totals.orders > 0
              ? Math.round((data.totals.revenue / data.totals.orders) * 100) / 100
              : 0,
        }
      : {
          revenue: data.periods[period].revenue,
          orders: data.periods[period].orders,
          average: data.periods[period].average_order_value,
        }
    : null;

  const previous = period === "all" ? undefined : data?.periods[period].previous;
  const comparisonLabel = period === "all" ? "" : COMPARISON_LABELS[period];
  const outOfStock = data?.totals.out_of_stock_products ?? 0;
  const lowStock = Math.max((data?.totals.low_stock_products ?? 0) - outOfStock, 0);

  function scrollToLowStock() {
    document.getElementById("low-stock")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-4">
      {summary.isError ? <ErrorBox error={summary.error} onRetry={() => void summary.refetch()} /> : null}

      <Card
        title="Sales"
        action={
          <SegmentedTabs label="Sales period" value={period} onChange={onPeriodChange} options={PERIODS} />
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy={loading}>
          {loading ? (
            <>
              <TileSkeleton delta />
              <TileSkeleton delta />
              <div className="sm:col-span-2 lg:col-span-1">
                <TileSkeleton delta />
              </div>
            </>
          ) : (
            <>
              <Tile
                icon={DollarSign}
                label="Revenue"
                value={stats ? formatUsd(stats.revenue) : "-"}
                delta={
                  stats
                    ? deltaFor(stats.revenue, previous?.revenue, comparisonLabel)
                    : undefined
                }
              />
              <Tile
                icon={Receipt}
                label="Orders"
                value={stats ? String(stats.orders) : "-"}
                delta={
                  stats ? deltaFor(stats.orders, previous?.orders, comparisonLabel) : undefined
                }
              />
              <div className="sm:col-span-2 lg:col-span-1">
                <Tile
                  icon={Wallet}
                  label="Average order value"
                  value={stats ? formatUsd(stats.average) : "-"}
                  delta={
                    stats
                      ? deltaFor(stats.average, previous?.average_order_value, comparisonLabel)
                      : undefined
                  }
                />
              </div>
            </>
          )}
        </div>
        {data ? (
          <p className="mt-3 text-xs text-slate-600">
            Completed orders only. Days and weeks follow {data.timezone} (week starts Monday).
          </p>
        ) : null}
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy={loading}>
        {loading ? (
          <>
            <TileSkeleton />
            <TileSkeleton />
            <TileSkeleton hint />
            <TileSkeleton />
          </>
        ) : (
          <>
            <Tile icon={Users} label="Active staff" value={data ? String(data.totals.staff) : "-"} href="/admin/staff" />
            <Tile icon={Hash} label="Products" value={data ? String(data.totals.products) : "-"} href="/admin/products" />
            <Tile
              icon={AlertTriangle}
              label="Low stock alerts"
              value={data ? String(data.totals.low_stock_products) : "-"}
              tone={data && data.totals.low_stock_products > 0 ? "warning" : "default"}
              onClick={scrollToLowStock}
              hint={data ? `${outOfStock} out of stock \u00b7 ${lowStock} low` : undefined}
            />
            <Tile
              icon={Boxes}
              label="Inventory value"
              value={data ? formatUsd(data.totals.inventory_value) : "-"}
            />
          </>
        )}
      </div>
    </div>
  );
}
