"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import { PosSelect } from "@/components/pos/pos-select";
import { cashierOptionsQueryOptions } from "@/lib/query/admin";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime, formatKhr, formatOrderNumber, formatUsd } from "@/lib/format";
import { ordersQueryOptions, type OrdersFilter } from "@/lib/query/orders";
import { cn } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types/order";

const STATUS_STYLES: Record<OrderStatus, string> = {
  completed: "bg-emerald-100 text-emerald-900",
  pending: "bg-amber-100 text-amber-900",
  cancelled: "bg-slate-200 text-slate-800",
};

const selectClass =
  "h-11 rounded-lg border-2 border-slate-300 bg-white px-3 text-sm font-medium text-slate-900";

/**
 * Order table shared by the cashier (own orders) and the admin (all cashiers).
 * `admin` adds the cashier filter and column, and a date filter.
 */
export function OrdersTable({ admin = false }: { admin?: boolean }) {
  const [filter, setFilter] = useState<OrdersFilter>({
    status: "completed",
    paymentMethod: "all",
    date: "",
    userId: null,
    page: 1,
  });
  const [receipt, setReceipt] = useState<Order | null>(null);

  const orders = useQuery(ordersQueryOptions(filter));
  const cashiers = useQuery({ ...cashierOptionsQueryOptions(), enabled: admin });
  const columnCount = admin ? 7 : 5;
  const rows = orders.data?.orders ?? [];
  const pagination = orders.data?.pagination;

  return (
    <div
      className={
        admin
          ? "mx-auto w-full max-w-6xl space-y-4 p-4"
          : "mx-auto w-full max-w-5xl space-y-4 px-6 py-6"
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{admin ? "Orders" : "Order History"}</h1>
          <p className="text-sm text-slate-600">{admin ? "Every cashier's orders, newest first." : "Your orders, newest first."}</p>
        </div>

        {admin ? (
          <div className="flex flex-wrap gap-3">
            <label className="space-y-1 text-sm font-semibold text-slate-800">
              Status
              <select
                value={filter.status}
                onChange={(event) =>
                  setFilter({ ...filter, status: event.target.value as OrdersFilter["status"], page: 1 })
                }
                className={cn(selectClass, "block")}
              >
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
                <option value="cancelled">Cancelled</option>
                <option value="all">All</option>
              </select>
            </label>

            <label className="space-y-1 text-sm font-semibold text-slate-800">
              Cashier
              <select
                value={filter.userId ?? ""}
                onChange={(event) =>
                  setFilter({
                    ...filter,
                    userId: event.target.value === "" ? null : Number(event.target.value),
                    page: 1,
                  })
                }
                className={cn(selectClass, "block")}
              >
                <option value="">All cashiers</option>
                {(cashiers.data ?? []).map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-800">
              Date
              <Input
                type="date"
                value={filter.date}
                onChange={(event) => setFilter({ ...filter, date: event.target.value, page: 1 })}
                className="block h-11 border-2 border-slate-300 bg-white"
              />
            </label>

            <label className="space-y-1 text-sm font-semibold text-slate-800">
              Payment
              <select
                value={filter.paymentMethod}
                onChange={(event) =>
                  setFilter({
                    ...filter,
                    paymentMethod: event.target.value as OrdersFilter["paymentMethod"],
                    page: 1,
                  })
                }
                className={cn(selectClass, "block")}
              >
                <option value="all">All methods</option>
                <option value="cash">Cash</option>
                <option value="khqr">Bakong KHQR</option>
              </select>
            </label>
          </div>
        ) : (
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
        )}
      </div>

      {orders.isError ? (
        <div role="alert" className="flex items-center gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-950">
          <AlertCircle className="size-5 shrink-0" aria-hidden />
          <p className="flex-1 text-sm">{errorMessage(orders.error)}</p>
          <Button onClick={() => void orders.refetch()} className="h-10 bg-slate-900 text-white">
            Retry
          </Button>
        </div>
      ) : null}

      <div
        className={cn(
          "overflow-x-auto rounded-xl border-2 border-slate-200 bg-white",
          orders.isPlaceholderData && "opacity-60 transition-opacity",
        )}
      >
        <table className="w-full min-w-190 text-left text-sm">
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Date</th>
              {admin ? <th className="px-4 py-3">Cashier</th> : null}
              <th className="px-4 py-3">Payment</th>
              {admin ? <th className="px-4 py-3">Status</th> : null}
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {orders.isPending ? (
              <tr>
                <td colSpan={columnCount} className="p-10 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-slate-500" aria-label="Loading orders" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="p-10 text-center text-slate-600">
                  No orders match these filters.
                </td>
              </tr>
            ) : (
              rows.map((order) => (
                <tr key={order.id} className="text-slate-900">
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatOrderNumber(order.id)}</td>
                  <td className="px-4 py-3 tabular-nums">{formatDateTime(order.paid_at ?? order.created_at)}</td>
                  {admin ? <td className="px-4 py-3">{order.cashier?.name ?? "-"}</td> : null}
                  <td className="px-4 py-3">{order.payment_method === "cash" ? "Cash" : "Bakong KHQR"}</td>
                  {admin ? (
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
                  ) : null}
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

      {pagination && pagination.last_page > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between rounded-xl border-2 border-slate-200 bg-white p-2">
          <Button
            type="button"
            variant="outline"
            disabled={filter.page <= 1}
            onClick={() => setFilter({ ...filter, page: filter.page - 1 })}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </Button>
          <span className="text-sm font-semibold tabular-nums text-slate-800">
            Page {pagination.current_page} of {pagination.last_page} {"\u00b7"} {pagination.total} orders
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={filter.page >= pagination.last_page}
            onClick={() => setFilter({ ...filter, page: filter.page + 1 })}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      ) : null}

      <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
