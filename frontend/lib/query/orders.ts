import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { QueryValue } from "@/lib/api/query-string";
import { BUSINESS_TIMEZONE, dateInPhnomPenh } from "@/lib/format";
import type {
  DailySummary,
  Order,
  OrderResult,
  OrdersPage,
  OrderStatus,
  PaymentMethod,
} from "@/types/order";

export const ORDERS_PAGE_SIZE = 15;

export interface OrdersFilter {
  status: OrderStatus | "all";
  /** Order number search (admin), digits or #00009, or "". */
  search?: string;
  paymentMethod: PaymentMethod | "all";
  /** Y-m-d, or "" for any day. */
  date: string;
  /** Inclusive Y-m-d range start (admin date presets), or "". */
  from?: string;
  /** Inclusive Y-m-d range end (admin date presets), or "". */
  to?: string;
  /** Admin only: filter by cashier. */
  userId: number | null;
  page: number;
}

export function ordersQuery(filter: OrdersFilter): Record<string, QueryValue> {
  return {
    status: filter.status === "all" ? undefined : filter.status,
    search: filter.search?.trim() || undefined,
    payment_method: filter.paymentMethod === "all" ? undefined : filter.paymentMethod,
    date: filter.date || undefined,
    from: filter.from || undefined,
    to: filter.to || undefined,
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

const EXPORT_PAGE_SIZE = 100;

/** Every order matching a filter, page by page, for the admin CSV export. */
export async function fetchAllOrders(filter: OrdersFilter, signal?: AbortSignal): Promise<Order[]> {
  const all: Order[] = [];
  let page = 1;
  let lastPage = 1;

  do {
    const result = await api<OrdersPage>("orders", {
      query: { ...ordersQuery({ ...filter, page }), per_page: EXPORT_PAGE_SIZE },
      signal,
    });

    all.push(...result.orders);
    lastPage = result.pagination.last_page;
    page += 1;
  } while (page <= lastPage);

  return all;
}

/** The five latest completed orders for the admin dashboard feed. */
export function recentOrdersQueryOptions() {
  return queryOptions({
    queryKey: ["orders", "recent"] as const,
    queryFn: async ({ signal }) =>
      (
        await api<OrdersPage>("orders", {
          query: { status: "completed", page: 1, per_page: 5 },
          signal,
        })
      ).orders,
    refetchInterval: 30_000,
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

const RANGE_PAGE_SIZE = 100;
const MAX_RANGE_PAGES = 100;

/**
 * Summary for a date range (either end is Y-m-d, inclusive, business timezone).
 * The backend summary endpoint only takes one date, so this reads the cashier's
 * completed orders page by page (newest first) and totals the days in range.
 */
async function fetchRangeSummary(
  from: string,
  to: string,
  signal: AbortSignal,
): Promise<DailySummary> {
  const inRange: Order[] = [];
  let page = 1;
  let lastPage = 1;

  do {
    const result = await api<OrdersPage>("orders", {
      query: { status: "completed", page, per_page: RANGE_PAGE_SIZE },
      signal,
    });
    const rows = result.orders;

    for (const order of rows) {
      const day = dateInPhnomPenh(order.paid_at ?? order.created_at);

      if (day >= from && day <= to) inRange.push(order);
    }

    lastPage = result.pagination.last_page;

    // Orders come newest first: once this page reaches past the range, stop.
    const oldest = rows.at(-1);
    if (!oldest || dateInPhnomPenh(oldest.paid_at ?? oldest.created_at) < from) break;

    page += 1;
  } while (page <= lastPage && page <= MAX_RANGE_PAGES);

  const byMethod: DailySummary["by_method"] = {
    cash: { orders: 0, revenue: 0 },
    khqr: { orders: 0, revenue: 0 },
  };
  let revenue = 0;

  for (const order of inRange) {
    revenue += order.total_price;

    const bucket = byMethod[order.payment_method];
    if (bucket) {
      bucket.orders += 1;
      bucket.revenue = Math.round((bucket.revenue + order.total_price) * 100) / 100;
    }
  }

  const count = inRange.length;
  const totalRevenue = Math.round(revenue * 100) / 100;
  const first = inRange[0];

  return {
    date: from === to ? from : `${from}..${to}`,
    timezone: BUSINESS_TIMEZONE,
    cashier: first?.cashier ?? { id: 0, name: "" },
    total_revenue: totalRevenue,
    orders_count: count,
    average_order_value: count > 0 ? Math.round((totalRevenue / count) * 100) / 100 : 0,
    by_method: byMethod,
    recent_orders: inRange.slice(0, 10),
  };
}

export function rangeSummaryQueryOptions(from: string, to: string) {
  return queryOptions({
    queryKey: ["daily-summary", "range", from, to] as const,
    queryFn: ({ signal }) => fetchRangeSummary(from, to, signal),
  });
}
