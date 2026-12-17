import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { QueryValue } from "@/lib/api/query-string";
import type {
  DailySummary,
  OrderResult,
  OrdersPage,
  OrderStatus,
  PaymentMethod,
} from "@/types/order";

export const ORDERS_PAGE_SIZE = 15;

export interface OrdersFilter {
  status: OrderStatus | "all";
  paymentMethod: PaymentMethod | "all";
  /** Y-m-d, or "" for any day. */
  date: string;
  /** Admin only: filter by cashier. */
  userId: number | null;
  page: number;
}

export function ordersQuery(filter: OrdersFilter): Record<string, QueryValue> {
  return {
    status: filter.status === "all" ? undefined : filter.status,
    payment_method: filter.paymentMethod === "all" ? undefined : filter.paymentMethod,
    date: filter.date || undefined,
    user_id: filter.userId ?? undefined,
    page: filter.page,
    per_page: ORDERS_PAGE_SIZE,
  };
}

export function ordersQueryOptions(filter: OrdersFilter) {
  return queryOptions({
    queryKey: ["orders", ordersQuery(filter)] as const,
    queryFn: ({ signal }) =>
      api<OrdersPage>("orders", { query: ordersQuery(filter), signal }),
    placeholderData: keepPreviousData,
  });
}

export function orderQueryOptions(id: number) {
  return queryOptions({
    queryKey: ["order", id] as const,
    queryFn: async ({ signal }) => (await api<OrderResult>(`orders/${id}`, { signal })).order,
  });
}

export function dailySummaryQueryOptions(date: string) {
  return queryOptions({
    queryKey: ["daily-summary", date] as const,
    queryFn: ({ signal }) =>
      api<DailySummary>("orders/daily-summary", { query: { date }, signal }),
  });
}
