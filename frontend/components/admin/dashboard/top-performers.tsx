"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { Card, ErrorBox, SegmentedTabs } from "@/components/admin/common";
import { formatUsd } from "@/lib/format";
import {
  topCategoriesQueryOptions,
  topProductsQueryOptions,
  topStaffQueryOptions,
} from "@/lib/query/admin";
import type { TopPeriod } from "@/types/admin";

const PERIODS: { value: TopPeriod; label: string }[] = [
  { value: "day", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "all", label: "All" },
];

function Empty() {
  return <p className="py-6 text-center text-sm text-slate-600">No sales in this period yet.</p>;
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}

function Rank({ n }: { n: number }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
      {n}
    </span>
  );
}

function TopProducts({ period }: { period: TopPeriod }) {
  const query = useQuery(topProductsQueryOptions(period));

  return (
    <Card title="Top products">
      {query.isError ? (
        <ErrorBox error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Skeleton />
      ) : query.data.length === 0 ? (
        <Empty />
      ) : (
        <ol className="divide-y divide-slate-200">
          {query.data.map((product, index) => (
            <li key={product.product_id} className="flex items-center gap-3 py-2.5">
              <Rank n={index + 1} />
              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">
                {product.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.image_url} alt="" className="size-full object-cover" />
                ) : (
                  <ImageOff className="size-4" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{product.name}</p>
                <p className="text-xs tabular-nums text-slate-600">{product.quantity_sold} sold</p>
              </div>
              <p className="font-bold tabular-nums text-slate-900">{formatUsd(product.revenue)}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function TopCategories({ period }: { period: TopPeriod }) {
  const query = useQuery(topCategoriesQueryOptions(period));

  return (
    <Card title="Top categories">
      {query.isError ? (
        <ErrorBox error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Skeleton />
      ) : query.data.length === 0 ? (
        <Empty />
      ) : (
        <ol className="divide-y divide-slate-200">
          {query.data.map((category, index) => (
            <li key={category.category_id ?? "none"} className="flex items-center gap-3 py-2.5">
              <Rank n={index + 1} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">
                  {category.category_id === null ? "Uncategorized" : category.name}
                </p>
                <p className="text-xs tabular-nums text-slate-600">{category.quantity_sold} sold</p>
              </div>
              <p className="font-bold tabular-nums text-slate-900">{formatUsd(category.revenue)}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function TopStaff({ period }: { period: TopPeriod }) {
  const query = useQuery(topStaffQueryOptions(period));

  return (
    <Card title="Top staff">
      {query.isError ? (
        <ErrorBox error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Skeleton />
      ) : query.data.length === 0 ? (
        <Empty />
      ) : (
        <ol className="divide-y divide-slate-200">
          {query.data.map((member, index) => (
            <li key={member.user_id} className="flex items-center gap-3 py-2.5">
              <Rank n={index + 1} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{member.name}</p>
                <p className="truncate text-xs text-slate-600">{member.email}</p>
                <p className="text-xs tabular-nums text-slate-600">{member.orders} {member.orders === 1 ? "order" : "orders"}</p>
              </div>
              <p className="font-bold tabular-nums text-slate-900">{formatUsd(member.revenue)}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export function TopPerformers() {
  const [period, setPeriod] = useState<TopPeriod>("month");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">Top performers</h2>
        <SegmentedTabs label="Top performers period" value={period} onChange={setPeriod} options={PERIODS} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <TopProducts period={period} />
        <TopCategories period={period} />
        <TopStaff period={period} />
      </div>
    </div>
  );
}
