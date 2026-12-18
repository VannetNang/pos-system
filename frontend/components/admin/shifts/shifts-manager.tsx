"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Eye, Search, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorBox, PageShell, Pager } from "@/components/admin/common";
import { cashierOptionsQueryOptions } from "@/lib/query/admin";
import { shiftDate } from "@/lib/dates";
import { formatDateTime, formatKhr, formatOrderNumber, formatUsd, todayInPhnomPenh } from "@/lib/format";
import { shiftDetailQueryOptions, shiftsQueryOptions, type ShiftFilter } from "@/lib/query/shifts";
import { cn } from "@/lib/utils";
import type { Shift, ShiftStatus } from "@/types/shift";
import type { User } from "@/types/user";

const BRAND_SELECT_CLASS =
  "h-11 w-full cursor-pointer appearance-none rounded-lg border border-[#0d253f]/15 bg-white pl-3 pr-9 text-sm font-semibold text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

const BRAND_DATE_CLASS =
  "h-11 w-[138px] shrink-0 cursor-pointer rounded-lg border border-[#0d253f]/15 bg-white px-3 text-sm font-semibold text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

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
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]" aria-hidden />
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

    return needle ? cashiers.filter((user) => user.name.toLowerCase().includes(needle)) : cashiers;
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
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]" aria-hidden />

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
                  value === null ? "bg-[#4cc9f0]/20 text-[#0d253f]" : "text-[#0d253f] hover:bg-[#f4f7fa]",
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
                      value === user.id ? "bg-[#4cc9f0]/20 text-[#0d253f]" : "text-[#0d253f] hover:bg-[#f4f7fa]",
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

function varianceTone(variance: number | null): "positive" | "negative" | "zero" | "pending" {
  if (variance === null) return "pending";
  if (variance < 0) return "negative";
  if (variance > 0) return "positive";
  return "zero";
}

function VarianceBadge({ variance, large = false }: { variance: number | null; large?: boolean }) {
  const tone = varianceTone(variance);
  const signed =
    variance === null
      ? "Pending"
      : variance === 0
        ? formatUsd(0)
        : `${variance > 0 ? "+" : "\u2212"}${formatUsd(Math.abs(variance))}`;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-bold tabular-nums",
        large ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs",
        tone === "negative" && "bg-[#d90429]/12 text-[#d90429]",
        tone === "positive" && "bg-[#ffd166] text-[#3d2c00]",
        tone === "zero" && "bg-[#38b000]/15 text-[#1e5c00]",
        tone === "pending" && "bg-slate-100 text-slate-600",
      )}
    >
      {signed}
    </span>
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

function ShiftRowsSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <tr key={index} className="border-t border-slate-200">
          {Array.from({ length: 8 }).map((__, cell) => (
            <td key={cell} className="px-4 py-3">
              {cell === 7 ? (
                <div className="flex justify-end">
                  <Skeleton className="h-10 w-28 rounded-lg" />
                </div>
              ) : (
                <Skeleton className={cn("h-4", cell === 5 ? "w-16 rounded-full" : "w-20")} />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function ShiftDetailDialog({ shiftId, onClose }: { shiftId: number | null; onClose: () => void }) {
  const detail = useQuery({ ...shiftDetailQueryOptions(shiftId ?? 0), enabled: shiftId !== null });
  const shift = shiftId !== null ? detail.data : undefined;

  return (
    <Dialog open={shiftId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl text-[#0d253f]">
            <Wallet className="size-5 text-[#0096c7]" aria-hidden />
            {shift ? `${shift.cashier?.name ?? "Cashier"} — Shift #${shift.id}` : "Shift Details"}
          </DialogTitle>
          <DialogDescription>Cash drawer summary, handover notes and orders from this shift.</DialogDescription>
        </DialogHeader>

        {detail.isPending && shiftId !== null ? (
          <div className="space-y-3 py-2" aria-busy="true">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </div>
        ) : detail.isError ? (
          <ErrorBox error={detail.error} onRetry={() => void detail.refetch()} />
        ) : shift ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border-2 border-slate-200 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Opened</p>
                <p className="text-sm font-semibold tabular-nums text-[#0d253f]">{formatDateTime(shift.opened_at)}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Closed</p>
                <p className="text-sm font-semibold tabular-nums text-[#0d253f]">
                  {shift.closed_at ? formatDateTime(shift.closed_at) : "Still open"}
                </p>
              </div>
              <div className="rounded-xl border-2 border-slate-200 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
                <span
                  className={cn(
                    "mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold capitalize",
                    shift.status === "open" ? "bg-[#38b000]/15 text-[#1e5c00]" : "bg-slate-200 text-slate-700",
                  )}
                >
                  {shift.status}
                </span>
                <p className="mt-2 text-xs text-slate-600">
                  KHR float: <span className="font-semibold tabular-nums">{formatKhr(shift.opening_cash_khr)}</span>
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border-2 border-slate-200">
              <dl className="divide-y divide-slate-200 text-sm">
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Opening Float (USD)</dt>
                  <dd className="font-semibold tabular-nums text-[#0d253f]">{formatUsd(shift.opening_cash_usd)}</dd>
                </div>
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Expected Cash (float + cash sales)</dt>
                  <dd className="font-semibold tabular-nums text-[#0d253f]">{formatUsd(shift.expected_cash_usd)}</dd>
                </div>
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Actual Cash</dt>
                  <dd className="font-semibold tabular-nums text-[#0d253f]">
                    {shift.actual_cash_usd !== null ? formatUsd(shift.actual_cash_usd) : "Not counted yet"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Cash Variance</dt>
                  <dd>
                    <VarianceBadge variance={shift.variance_usd} large />
                  </dd>
                </div>
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Orders</dt>
                  <dd className="font-semibold tabular-nums text-[#0d253f]">{shift.total_orders}</dd>
                </div>
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Total Sales (USD)</dt>
                  <dd className="font-semibold tabular-nums text-[#0d253f]">{formatUsd(shift.total_sales_usd)}</dd>
                </div>
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-600">Bakong KHQR Sales</dt>
                  <dd className="font-semibold tabular-nums text-[#0d253f]">{formatUsd(shift.total_khqr_usd)}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0d253f]">Handover Notes</h3>
              <div className="mt-1.5 rounded-xl border-2 border-slate-200 bg-[#f4f7fa] p-3 text-sm text-slate-700">
                {shift.notes ? (
                  <p className="whitespace-pre-wrap">{shift.notes}</p>
                ) : (
                  <p className="text-slate-500">No handover notes for this shift.</p>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0d253f]">Orders ({shift.orders.length})</h3>
              {shift.orders.length === 0 ? (
                <p className="mt-1.5 rounded-xl border-2 border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
                  No completed orders during this shift.
                </p>
              ) : (
                <ul className="mt-1.5 divide-y divide-slate-200 overflow-hidden rounded-xl border-2 border-slate-200">
                  {shift.orders.map((order) => (
                    <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                      <span className="font-semibold tabular-nums text-[#0d253f]">{formatOrderNumber(order.id)}</span>
                      <span className="text-xs tabular-nums text-slate-600">{formatDateTime(order.paid_at ?? order.created_at)}</span>
                      <span className="text-xs font-semibold text-slate-600">
                        {order.payment_method === "cash" ? "Cash" : "Bakong KHQR"}
                      </span>
                      <span className="font-bold tabular-nums text-[#0d253f]">{formatUsd(order.total_price)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function ShiftsManager() {
  const today = todayInPhnomPenh();
  const [filter, setFilter] = useState<ShiftFilter>({
    userId: null,
    status: "all",
    date: "",
    from: "",
    to: "",
    page: 1,
  });
  const [preset, setPreset] = useState<PeriodPreset>("all");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const [detailId, setDetailId] = useState<number | null>(null);

  const range = resolveRange(preset, customFrom, customTo, today);
  const rangeFilter: ShiftFilter = {
    ...filter,
    date: range.from && range.from === range.to ? range.from : "",
    from: range.from && range.from !== range.to ? range.from : "",
    to: range.from && range.from !== range.to ? range.to : "",
  };

  const shifts = useQuery(shiftsQueryOptions(rangeFilter));
  const cashiers = useQuery(cashierOptionsQueryOptions());

  const rows = shifts.data?.shifts ?? [];
  const pagination = shifts.data?.pagination;
  const summary = shifts.data?.summary;
  const showSkeleton = shifts.isPending || shifts.isPlaceholderData;
  const kpiLoading = shifts.isPending || shifts.isFetching;
  const variance = summary?.total_cash_variance ?? 0;
  const varianceColor =
    variance < 0 ? "text-[#d90429]" : variance > 0 ? "text-[#b45309]" : "text-[#38b000]";

  return (
    <PageShell title="Shifts & Cash Drawer" description="Cash drawer counts, handover notes and shift sales by cashier.">
      <div className="flex flex-nowrap items-center gap-3 overflow-x-auto pb-1">
        <CashierCombobox
          cashiers={cashiers.data ?? []}
          value={filter.userId}
          onChange={(userId) => setFilter({ ...filter, userId, page: 1 })}
        />

        <BrandSelect
          aria-label="Status"
          value={filter.status}
          onChange={(event) =>
            setFilter({ ...filter, status: event.target.value as ShiftStatus | "all", page: 1 })
          }
          className="w-44"
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active Shifts" loading={kpiLoading}>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">{summary?.active_shifts ?? 0}</p>
          <p className="mt-1 text-xs font-semibold text-slate-600">Currently open</p>
        </KpiCard>

        <KpiCard label="Closed Shifts" loading={kpiLoading}>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">{summary?.closed_shifts ?? 0}</p>
          <p className="mt-1 text-xs font-semibold text-slate-600">In selected range</p>
        </KpiCard>

        <KpiCard label="Total Cash Variance" loading={kpiLoading}>
          <p className={cn("mt-1 text-2xl font-extrabold tabular-nums", varianceColor)}>
            {variance > 0 ? "+" : variance < 0 ? "\u2212" : ""}
            {formatUsd(Math.abs(variance))}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            {variance < 0 ? "Short" : variance > 0 ? "Over" : "Balanced"}
          </p>
        </KpiCard>

        <KpiCard label="Total Shift Sales" loading={kpiLoading}>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0d253f]">
            {formatUsd(summary?.total_sales_usd ?? 0)}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-600">USD across matching shifts</p>
        </KpiCard>
      </div>

      {shifts.isError ? <ErrorBox error={shifts.error} onRetry={() => void shifts.refetch()} /> : null}

      <div className="overflow-x-auto rounded-xl border-2 border-slate-200 bg-white">
        <table className="w-full min-w-[68rem] text-left text-sm" aria-busy={showSkeleton}>
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Cashier</th>
              <th className="px-4 py-3">Opened {"\u2192"} Closed</th>
              <th className="px-4 py-3 text-right">Opening Float</th>
              <th className="px-4 py-3 text-right">Expected Cash</th>
              <th className="px-4 py-3 text-right">Actual Cash</th>
              <th className="px-4 py-3 text-center">Variance</th>
              <th className="px-4 py-3 text-right">Orders / Sales</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {showSkeleton ? (
              <ShiftRowsSkeleton />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-slate-600">
                  No shifts match these filters.
                </td>
              </tr>
            ) : (
              rows.map((shift: Shift) => (
                <tr key={shift.id} className="text-[#0d253f] transition-colors hover:bg-[#f4f7fa]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{shift.cashier?.name ?? "-"}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold capitalize",
                          shift.status === "open"
                            ? "bg-[#38b000]/15 text-[#1e5c00]"
                            : "bg-slate-200 text-slate-700",
                        )}
                      >
                        {shift.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-700">
                    <p>{formatDateTime(shift.opened_at)}</p>
                    <p className="text-slate-500">
                      {shift.closed_at ? `\u2192 ${formatDateTime(shift.closed_at)}` : "\u2192 still open"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <p className="font-semibold">{formatUsd(shift.opening_cash_usd)}</p>
                    {shift.opening_cash_khr > 0 ? (
                      <p className="text-xs text-slate-500">{formatKhr(shift.opening_cash_khr)}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatUsd(shift.expected_cash_usd)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {shift.actual_cash_usd !== null ? (
                      formatUsd(shift.actual_cash_usd)
                    ) : (
                      <span className="text-slate-400">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <VarianceBadge variance={shift.variance_usd} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <p className="font-semibold">{formatUsd(shift.total_sales_usd)}</p>
                    <p className="text-xs text-slate-500">
                      {shift.total_orders} {shift.total_orders === 1 ? "order" : "orders"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={() => setDetailId(shift.id)}
                        className="h-10 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]"
                      >
                        <Eye className="size-4 text-[#4cc9f0]" aria-hidden /> View Details
                      </Button>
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
        fetching={shifts.isFetching}
        onPage={(page) => setFilter({ ...filter, page })}
        noun="shifts"
      />

      <ShiftDetailDialog shiftId={detailId} onClose={() => setDetailId(null)} />
    </PageShell>
  );
}
