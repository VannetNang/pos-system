"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, DollarSign, Hash, Receipt, Users, Wallet } from "lucide-react";
import { Card, ErrorBox, SegmentedTabs } from "@/components/admin/common";
import { formatUsd } from "@/lib/format";
import { summaryQueryOptions } from "@/lib/query/admin";
import { cn } from "@/lib/utils";

type KpiPeriod = "day" | "week" | "month" | "all";

const PERIODS: { value: KpiPeriod; label: string }[] = [
  { value: "day", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All Time" },
];

function Tile({
  icon: Icon,
  label,
  value,
  tone = "default",
  href,
  hint,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  tone?: "default" | "warning";
  href?: string;
  hint?: string;
}) {
  const body = (
    <div
      className={cn(
        "h-full rounded-xl border-2 p-4 transition-colors",
        tone === "warning"
          ? "border-amber-500 bg-amber-50 hover:bg-amber-100"
          : "border-slate-200 bg-white",
      )}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-600">{hint}</p> : null}
    </div>
  );

  return href ? (
    <Link href={href} className="block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400">
      {body}
    </Link>
  ) : (
    body
  );
}

export function KpiSection() {
  const [period, setPeriod] = useState<KpiPeriod>("day");
  const summary = useQuery(summaryQueryOptions());
  const data = summary.data;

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

  return (
    <div className="space-y-4">
      {summary.isError ? <ErrorBox error={summary.error} onRetry={() => void summary.refetch()} /> : null}

      <Card
        title="Sales"
        action={<SegmentedTabs label="Sales period" value={period} onChange={setPeriod} options={PERIODS} />}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Tile icon={DollarSign} label="Revenue" value={stats ? formatUsd(stats.revenue) : "-"} />
          <Tile icon={Receipt} label="Orders" value={stats ? String(stats.orders) : "-"} />
          <Tile icon={Wallet} label="Average order value" value={stats ? formatUsd(stats.average) : "-"} />
        </div>
        {data ? (
          <p className="mt-3 text-xs text-slate-600">
            Completed orders only. Days and weeks follow {data.timezone} (week starts Monday).
          </p>
        ) : null}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={Users} label="Active staff" value={data ? String(data.totals.staff) : "-"} href="/admin/staff" />
        <Tile icon={Hash} label="Products" value={data ? String(data.totals.products) : "-"} href="/admin/products" />
        <Tile
          icon={AlertTriangle}
          label="Low stock alerts"
          value={data ? String(data.totals.low_stock_products) : "-"}
          tone={data && data.totals.low_stock_products > 0 ? "warning" : "default"}
          href="/admin/products?low_stock=1"
          hint={data ? `Fewer than ${data.totals.low_stock_threshold} units` : undefined}
        />
        <Tile
          icon={Boxes}
          label="Inventory value"
          value={data ? formatUsd(data.totals.inventory_value) : "-"}
        />
      </div>
    </div>
  );
}
