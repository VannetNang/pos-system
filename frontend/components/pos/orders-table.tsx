"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Download, Loader2, Receipt, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBox, PageShell, Pager } from "@/components/admin/common";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import { PosSelect } from "@/components/pos/pos-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cashierOptionsQueryOptions } from "@/lib/query/admin";
import { shiftDate } from "@/lib/dates";
import { formatDateTime, formatKhr, formatOrderNumber, formatUsd, todayInPhnomPenh } from "@/lib/format";
import { fetchAllOrders, ordersQueryOptions, type OrdersFilter } from "@/lib/query/orders";
import { cn } from "@/lib/utils";
import type { Order, OrdersPage, OrderStatus } from "@/types/order";
import type { User } from "@/types/user";

const STATUS_STYLES: Record<OrderStatus, string> = {
  completed: "bg-[#38b000]/15 text-[#1e5c00]",
  pending: "bg-[#ffd166] text-[#3d2c00]",
  cancelled: "bg-[#d90429]/15 text-[#a3001f]",
};

const PAYMENT_STYLES: Record<Order["payment_method"], string> = {
  cash: "bg-[#4cc9f0]/25 text-[#0d253f]",
  khqr: "bg-[#0096c7]/15 text-[#0077b6]",
};

const BRAND_SELECT_CLASS =
  "h-11 w-full cursor-pointer appearance-none rounded-lg border border-[#0d253f]/15 bg-white pl-3 pr-9 text-sm font-semibold text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

const BRAND_DATE_CLASS =
  "h-11 w-[138px] shrink-0 cursor-pointer rounded-lg border border-[#0d253f]/15 bg-white px-3 text-sm font-semibold text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

/** KHR per USD, used for the KPI riel equivalent. */
const KHR_RATE = 4100;

function itemCount(order: Order): number {
  return (order.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
}

function formatItems(count: number): string {
  return `${count} ${count === 1 ? "item" : "items"}`;
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

type PeriodPreset = "all" | "today" | "yesterday" | "last3" | "last7" | "lastMonth" | "lastYear" | "custom";

const PERIOD_PRESETS: { value: PeriodPreset; label: string; days: number | null }[] = [
  { value: "all", label: "All time", days: null },
  { value: "today", label: "Today", days: 1 },
  { value: "yesterday", label: "Yesterday", days: 0 },
  { value: "last3", label: "Last 3 days", days: 3 },
  { value: "last7", label: "Last 7 days", days: 7 },
  { value: "lastMonth", label: "Last month", days: 30 },
  { value: "lastYear", label: "Last year", days: 365 },
  { value: "custom", label: "Custom", days: null },
];

/** Same rolling-window presets as /pos/summary (My Shift). */
function resolveRange(
  preset: PeriodPreset,
  customFrom: string,
  customTo: string,
  today: string,
): { from: string; to: string } {
  if (preset === "all") return { from: "", to: "" };

  if (preset === "custom") {
    const a = customFrom || today;
    const b = customTo || today;

    return a <= b ? { from: a, to: b } : { from: b, to: a };
  }

  if (preset === "yesterday") {
    const yesterday = shiftDate(today, -1);

    return { from: yesterday, to: yesterday };
  }

  const option = PERIOD_PRESETS.find((item) => item.value === preset) ?? PERIOD_PRESETS[1];
  const days = option.days ?? 1;

  return { from: shiftDate(today, -(days - 1)), to: today };
}

function BrandSelect({
  className,
  children,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <select {...props} className={BRAND_SELECT_CLASS}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]"
        aria-hidden
      />
    </div>
  );
}

function CashierCombobox({
  cashiers,
  value,
  onChange,
}: {
  cashiers: User[];
  value: number | null;
  onChange: (userId: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = cashiers.find((user) => user.id === value) ?? null;

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const matches = useMemo(() => {
    const needle = term.trim().toLowerCase();

    return needle
      ? cashiers.filter((user) => user.name.toLowerCase().includes(needle))
      : cashiers;
  }, [cashiers, term]);

  function pick(userId: number | null) {
    onChange(userId);
    setTerm("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Cashier"
        onClick={() => {
          if (open) setTerm("");
          setOpen(!open);
        }}
        className={cn(BRAND_SELECT_CLASS, "w-52 truncate pr-9 text-left")}
      >
        {selected ? selected.name : "All cashiers"}
      </button>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]"
        aria-hidden
      />

      {open ? (
        <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-64 overflow-hidden rounded-xl border border-[#0d253f]/15 bg-white shadow-lg">
          <div className="relative border-b border-[#0d253f]/10 p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <input
              autoFocus
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search cashier"
              aria-label="Search cashier"
              className="h-10 w-full rounded-lg border border-[#0d253f]/15 bg-white pl-9 pr-3 text-sm font-medium text-[#0d253f] outline-none focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
            />
          </div>
          <ul role="listbox" aria-label="Cashiers" className="max-h-60 overflow-y-auto p-1">
            <li>
              <button
                type="button"
                role="option"
                aria-selected={value === null}
                onClick={() => pick(null)}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
                  value === null
                    ? "bg-[#4cc9f0]/20 text-[#0d253f]"
                    : "text-[#0d253f] hover:bg-[#f4f7fa]",
                )}
              >
                All cashiers
                {value === null ? <Check className="size-4 text-[#0096c7]" aria-hidden /> : null}
              </button>
            </li>
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-500">No cashier found</li>
            ) : (
              matches.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === user.id}
                    onClick={() => pick(user.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
                      value === user.id
                        ? "bg-[#4cc9f0]/20 text-[#0d253f]"
                        : "text-[#0d253f] hover:bg-[#f4f7fa]",
                    )}
                  >
                    <span className="truncate">{user.name}</span>
                    {value === user.id ? <Check className="size-4 shrink-0 text-[#0096c7]" aria-hidden /> : null}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function OrderRowsSkeleton({ admin }: { admin: boolean }) {
  return (
    <>
      {Array.from({ length: admin ? 7 : 6 }).map((_, index) => (
        <tr key={index} className="border-t border-slate-200">
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-20" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-36" />
          </td>
          {admin ? (
            <>
              <td className="px-4 py-3">
                <Skeleton className="h-4 w-24" />
              </td>
              <td className="px-4 py-3">
                <Skeleton className="h-4 w-14" />
              </td>
            </>
          ) : null}
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-16 rounded-full" />
          </td>
          {admin ? (
            <td className="px-4 py-3">
              <Skeleton className="h-5 w-20 rounded-full" />
            </td>
          ) : null}
          <td className="px-4 py-3">
            <div className="flex flex-col items-end gap-1.5">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-3 w-20" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-10 w-20 rounded-lg" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

function KpiCard({
  label,
  loading,
  children,
}: {
  label: string;
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="h-full rounded-xl border-2 border-slate-200 bg-white p-4" aria-busy={loading}>
      <p className="text-sm font-semibold text-slate-600">{label}</p>
      {loading ? (
        <div className="space-y-2 pt-1">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-3.5 w-20" />
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function KpiRow({ summary, loading }: { summary: OrdersPage["summary"]; loading: boolean }) {
  const cash = summary?.by_method.cash ?? { orders: 0, revenue: 0 };
  const khqr = summary?.by_method.khqr ?? { orders: 0, revenue: 0 };
  const revenue = summary?.revenue ?? 0;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Revenue" loading={loading}>
        <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">{formatUsd(revenue)}</p>
        <p className="mt-1 text-xs font-semibold tabular-nums text-slate-600">
          {formatKhr(Math.round(revenue * KHR_RATE))}
        </p>
      </KpiCard>

      <KpiCard label="Orders" loading={loading}>
        <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">
          {summary?.orders_count ?? 0}
        </p>
        <p className="mt-1 text-xs font-semibold text-slate-600">Matching filters</p>
      </KpiCard>

      <KpiCard label="Average order value" loading={loading}>
        <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">
          {formatUsd(summary?.average_order_value ?? 0)}
        </p>
        <p className="mt-1 text-xs font-semibold text-slate-600">Per matching order</p>
      </KpiCard>

      <KpiCard label="Payment split" loading={loading}>
        <div className="mt-2 space-y-1.5 text-sm font-bold tabular-nums text-[#0d253f]">
          <p className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-slate-600">
              <span className="size-2 rounded-full bg-[#4cc9f0]" aria-hidden /> Cash
            </span>
            {formatUsd(cash.revenue)}
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-slate-600">
              <span className="size-2 rounded-full bg-[#0096c7]" aria-hidden /> Bakong KHQR
            </span>
            {formatUsd(khqr.revenue)}
          </p>
        </div>
      </KpiCard>
    </div>
  );
}

/**
 * Order table shared by the cashier (own orders) and the admin (all cashiers).
 * `admin` adds the cashier filter and column, and a date filter.
 */
export function OrdersTable({
  admin = false,
  initialCashierId = null,
}: {
  admin?: boolean;
  initialCashierId?: number | null;
}) {
  const today = todayInPhnomPenh();
  const [filter, setFilter] = useState<OrdersFilter>({
    status: "completed",
    paymentMethod: "all",
    date: "",
    from: "",
    to: "",
    userId: initialCashierId,
    page: 1,
  });
  const [preset, setPreset] = useState<PeriodPreset>("all");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const [searchInput, setSearchInput] = useState("");
  const [exporting, setExporting] = useState(false);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const search = useDebouncedValue(searchInput.trim(), 250);

  const range = resolveRange(preset, customFrom, customTo, today);
  const queryFilter: OrdersFilter = {
    ...filter,
    search,
    date: range.from && range.from === range.to ? range.from : "",
    from: range.from && range.from !== range.to ? range.from : "",
    to: range.from && range.from !== range.to ? range.to : "",
  };

  const orders = useQuery(ordersQueryOptions(queryFilter));
  const cashiers = useQuery({ ...cashierOptionsQueryOptions(), enabled: admin });
  const rows = orders.data?.orders ?? [];
  const pagination = orders.data?.pagination;
  const summary = orders.data?.summary;
  const showSkeleton = orders.isPending || orders.isPlaceholderData;
  const kpiLoading = orders.isPending || orders.isFetching;

  async function exportCsv() {
    if (exporting) return;

    setExporting(true);

    try {
      const all = await fetchAllOrders(queryFilter);
      const header = [
        "Order #",
        "Date",
        "Cashier",
        "Items Count",
        "Payment Method",
        "Status",
        "Total USD",
        "Total KHR",
      ];
      const lines = all.map((order) =>
        [
          formatOrderNumber(order.id),
          formatDateTime(order.paid_at ?? order.created_at),
          order.cashier?.name ?? "-",
          String(itemCount(order)),
          order.payment_method === "cash" ? "Cash" : "Bakong KHQR",
          order.status,
          order.total_price.toFixed(2),
          order.total_khr !== null ? String(order.total_khr) : "",
        ]
          .map(csvCell)
          .join(","),
      );
      const blob = new Blob([`\uFEFF${[header.join(","), ...lines].join("\r\n")}`], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `orders-${today}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Keep the page as it is; the table error box already shows API problems.
    } finally {
      setExporting(false);
    }
  }

  if (admin) {
    return (
      <PageShell
        title="Orders"
        description="Every cashier's orders, newest first."
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={exporting}
            onClick={() => void exportCsv()}
            className="h-11 border-2 border-[#0d253f]/20 bg-white font-semibold text-[#0d253f] hover:border-[#0096c7] hover:bg-[#4cc9f0]/15"
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin text-[#0096c7]" aria-hidden />
            ) : (
              <Download className="size-4 text-[#0096c7]" aria-hidden />
            )}
            {exporting ? "Exporting..." : "Export CSV"}
          </Button>
        }
      >
        <div className="flex flex-nowrap items-center gap-3 overflow-x-auto pb-1">
          <div className="relative w-56 shrink-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]"
              aria-hidden
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setFilter({ ...filter, page: 1 });
              }}
              placeholder="Search order #"
              aria-label="Search by order number"
              className="h-11 w-full rounded-lg border border-[#0d253f]/15 bg-white pl-9 pr-3 text-sm font-semibold text-[#0d253f] outline-none transition-colors placeholder:font-medium placeholder:text-slate-400 hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
            />
          </div>

          <CashierCombobox
            cashiers={cashiers.data ?? []}
            value={filter.userId}
            onChange={(userId) => setFilter({ ...filter, userId, page: 1 })}
          />

          <BrandSelect
            aria-label="Method"
            value={filter.paymentMethod}
            onChange={(event) =>
              setFilter({
                ...filter,
                paymentMethod: event.target.value as OrdersFilter["paymentMethod"],
                page: 1,
              })
            }
            className="w-44"
          >
            <option value="all">All methods</option>
            <option value="cash">Cash</option>
            <option value="khqr">Bakong KHQR</option>
          </BrandSelect>

          <BrandSelect
            aria-label="Time"
            value={preset}
            onChange={(event) => {
              setPreset(event.target.value as PeriodPreset);
              setFilter({ ...filter, page: 1 });
            }}
            className="w-40"
          >
            {PERIOD_PRESETS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </BrandSelect>

          {preset === "custom" ? (
            <div className="flex shrink-0 flex-nowrap items-center gap-2">
              <input
                type="date"
                aria-label="From date"
                value={customFrom}
                max={today}
                onChange={(event) => {
                  if (!event.target.value) return;
                  setCustomFrom(event.target.value);
                  setFilter({ ...filter, page: 1 });
                }}
                className={BRAND_DATE_CLASS}
              />
              <span className="text-sm font-semibold text-slate-500" aria-hidden>
                {"\u2013"}
              </span>
              <input
                type="date"
                aria-label="To date"
                value={customTo}
                max={today}
                onChange={(event) => {
                  if (!event.target.value) return;
                  setCustomTo(event.target.value);
                  setFilter({ ...filter, page: 1 });
                }}
                className={BRAND_DATE_CLASS}
              />
            </div>
          ) : null}
        </div>

        <KpiRow summary={summary} loading={kpiLoading} />

        {orders.isError ? <ErrorBox error={orders.error} onRetry={() => void orders.refetch()} /> : null}

        <div className="overflow-x-auto rounded-xl border-2 border-slate-200 bg-white">
          <table className="w-full min-w-[60rem] text-left text-sm" aria-busy={showSkeleton}>
            <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Cashier</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {showSkeleton ? (
                <OrderRowsSkeleton admin />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-600">
                    No orders match these filters.
                  </td>
                </tr>
              ) : (
                rows.map((order) => (
                  <tr key={order.id} className="text-[#0d253f] transition-colors hover:bg-[#f4f7fa]">
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatOrderNumber(order.id)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatDateTime(order.paid_at ?? order.created_at)}</td>
                    <td className="px-4 py-3">{order.cashier?.name ?? "-"}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">{formatItems(itemCount(order))}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold",
                          PAYMENT_STYLES[order.payment_method],
                        )}
                      >
                        {order.payment_method === "cash" ? "Cash" : "Bakong KHQR"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold capitalize",
                          STATUS_STYLES[order.status],
                        )}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <p className="font-bold">{formatUsd(order.total_price)}</p>
                      {order.total_khr !== null ? (
                        <p className="text-xs text-slate-600">{formatKhr(order.total_khr)}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {order.status === "completed" ? (
                          <Button
                            type="button"
                            onClick={() => setReceipt(order)}
                            className="h-10 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]"
                          >
                            <Receipt className="size-4 text-[#4cc9f0]" aria-hidden /> View Receipt
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pager
          pagination={pagination}
          fetching={orders.isFetching}
          onPage={(page) => setFilter({ ...filter, page })}
          noun="orders"
        />

        <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />
      </PageShell>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Order History</h1>
          <p className="text-sm text-slate-600">Your orders, newest first.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PosSelect
            aria-label="Payment"
            value={filter.paymentMethod}
            onChange={(event) =>
              setFilter({
                ...filter,
                paymentMethod: event.target.value as OrdersFilter["paymentMethod"],
                page: 1,
              })
            }
            className="min-w-40"
          >
            <option value="all">All methods</option>
            <option value="cash">Cash</option>
            <option value="khqr">Bakong KHQR</option>
          </PosSelect>
        </div>
      </div>

      {orders.isError ? <ErrorBox error={orders.error} onRetry={() => void orders.refetch()} /> : null}

      <div className="overflow-x-auto rounded-xl border-2 border-slate-200 bg-white">
        <table className="w-full min-w-190 text-left text-sm" aria-busy={showSkeleton}>
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {showSkeleton ? (
              <OrderRowsSkeleton admin={false} />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-10 text-center text-slate-600">
                  No orders match these filters.
                </td>
              </tr>
            ) : (
              rows.map((order) => (
                <tr key={order.id} className="text-slate-900">
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatOrderNumber(order.id)}</td>
                  <td className="px-4 py-3 tabular-nums">{formatDateTime(order.paid_at ?? order.created_at)}</td>
                  <td className="px-4 py-3">{order.payment_method === "cash" ? "Cash" : "Bakong KHQR"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <p className="font-bold">{formatUsd(order.total_price)}</p>
                    {order.total_khr !== null ? (
                      <p className="text-xs text-slate-600">{formatKhr(order.total_khr)}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {order.status === "completed" ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setReceipt(order)}
                        className="h-10 border-2 border-slate-300 font-semibold"
                      >
                        View Receipt
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager
        pagination={pagination}
        fetching={orders.isFetching}
        onPage={(page) => setFilter({ ...filter, page })}
        noun="orders"
      />

      <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
