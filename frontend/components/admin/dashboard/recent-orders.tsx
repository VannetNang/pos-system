"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, ErrorBox } from "@/components/admin/common";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import { formatOrderNumber, formatTime, formatUsd } from "@/lib/format";
import { recentOrdersQueryOptions } from "@/lib/query/orders";
import { cn } from "@/lib/utils";
import type { Order } from "@/types/order";

function RowSkeleton() {
  return (
    <tr className="border-t border-slate-200">
      <td className="px-4 py-3">
        <Skeleton className="h-4 w-16" />
      </td>
      <td className="px-4 py-3">
        <Skeleton className="h-4 w-16" />
      </td>
      <td className="px-4 py-3">
        <Skeleton className="h-4 w-24" />
      </td>
      <td className="px-4 py-3">
        <Skeleton className="h-5 w-20 rounded-full" />
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end">
          <Skeleton className="h-4 w-16" />
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end">
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </td>
    </tr>
  );
}

export function RecentOrders() {
  const query = useQuery(recentOrdersQueryOptions());
  const [receipt, setReceipt] = useState<Order | null>(null);
  const loading = query.isPending || query.isFetching;
  const rows = query.data ?? [];

  return (
    <>
      <Card
        title="Recent orders"
        action={
          <Link
            href="/admin/orders"
            className="text-sm font-semibold text-[#0096c7] underline hover:text-[#0077b6]"
          >
            View all orders
          </Link>
        }
      >
        {query.isError ? (
          <ErrorBox error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] text-left text-sm" aria-busy={loading}>
              <thead className="text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 pb-2">Order #</th>
                  <th className="px-4 pb-2">Time</th>
                  <th className="px-4 pb-2">Cashier</th>
                  <th className="px-4 pb-2">Payment</th>
                  <th className="px-4 pb-2 text-right">Total USD</th>
                  <th className="px-4 pb-2 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, index) => <RowSkeleton key={index} />)
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="border-t border-slate-200 px-4 py-8 text-center text-slate-600">
                      No completed orders yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((order) => (
                    <tr
                      key={order.id}
                      className="border-t border-slate-200 text-[#0d253f] transition-colors hover:bg-[#f4f7fa]"
                    >
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {formatOrderNumber(order.id)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatTime(order.paid_at ?? order.created_at)}
                      </td>
                      <td className="px-4 py-3">{order.cashier?.name ?? "-"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-bold",
                            order.payment_method === "cash"
                              ? "bg-[#4cc9f0]/25 text-[#0d253f]"
                              : "bg-[#0096c7]/15 text-[#0077b6]",
                          )}
                        >
                          {order.payment_method === "cash" ? "Cash" : "Bakong KHQR"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatUsd(order.total_price)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            onClick={() => setReceipt(order)}
                            className="h-9 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]"
                          >
                            <Receipt className="size-4 text-[#4cc9f0]" aria-hidden /> View Receipt
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
