import "server-only";
import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/server";
import {
  DEFAULT_CATALOG,
  catalogQuery,
  categoriesQueryKey,
  productsQueryKey,
} from "@/lib/query/catalog";
import { rangeForDays } from "@/lib/dates";
import {
  insightsQueryOptions,
  lowStockQueryOptions,
  salesSeriesQueryOptions,
  summaryQueryOptions,
  topCategoriesQueryOptions,
  topProductsQueryOptions,
  topStaffQueryOptions,
} from "@/lib/query/admin";
import { dailySummaryQueryOptions, recentOrdersQueryOptions } from "@/lib/query/orders";
import type {
  AnalyticsSummary,
  DashboardInsights,
  LowStockData,
  SalesSeries,
  TopCategory,
  TopProduct,
  TopStaffMember,
} from "@/types/admin";
import type { CategoriesData } from "@/types/category";
import type { DailySummary, OrdersPage } from "@/types/order";
import type { ProductsPage } from "@/types/product";

/** One QueryClient per request, shared by every Server Component in the tree. */
export const getQueryClient = cache(
  () =>
    new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000 } },
    }),
);

/**
 * Warms the cache the Register screen reads on first paint. Both requests run
 * in parallel, so the terminal renders with products already on screen
 * (no client-side waterfall). Failures are swallowed: the client simply
 * refetches and shows its own error state.
 */
export async function prefetchRegister(): Promise<void> {
  const client = getQueryClient();

  await Promise.all([
    client.prefetchQuery({
      queryKey: categoriesQueryKey,
      queryFn: async () =>
        (await apiFetch<CategoriesData>("categories")).categories,
      staleTime: 5 * 60_000,
    }),
    client.prefetchQuery({
      queryKey: productsQueryKey(DEFAULT_CATALOG),
      queryFn: () =>
        apiFetch<ProductsPage>("products", { query: catalogQuery(DEFAULT_CATALOG) }),
    }),
  ]);
}

export async function prefetchDailySummary(date: string): Promise<void> {
  await getQueryClient().prefetchQuery({
    queryKey: dailySummaryQueryOptions(date).queryKey,
    queryFn: () => apiFetch<DailySummary>("orders/daily-summary", { query: { date } }),
  });
}

export const DEFAULT_SERIES_DAYS = 30;
export const DEFAULT_TOP_PERIOD = "month" as const;

/** Loads every dashboard widget in parallel on the server; the client hydrates with data on screen. */
export async function prefetchAdminDashboard(): Promise<void> {
  const client = getQueryClient();
  const range = rangeForDays(DEFAULT_SERIES_DAYS);
  const period = DEFAULT_TOP_PERIOD;

  await Promise.all([
    client.prefetchQuery({
      queryKey: summaryQueryOptions().queryKey,
      queryFn: () => apiFetch<AnalyticsSummary>("admin/analytics/summary"),
    }),
    client.prefetchQuery({
      queryKey: salesSeriesQueryOptions(range).queryKey,
      queryFn: () => apiFetch<SalesSeries>("admin/analytics/sales-series", { query: range }),
    }),
    client.prefetchQuery({
      queryKey: topProductsQueryOptions(period).queryKey,
      queryFn: async () =>
        (
          await apiFetch<{ products: TopProduct[] }>("admin/analytics/top-products", {
            query: { period, limit: 5 },
          })
        ).products,
    }),
    client.prefetchQuery({
      queryKey: topCategoriesQueryOptions(period).queryKey,
      queryFn: async () =>
        (
          await apiFetch<{ categories: TopCategory[] }>("admin/analytics/top-categories", {
            query: { period, limit: 5 },
          })
        ).categories,
    }),
    client.prefetchQuery({
      queryKey: topStaffQueryOptions(period).queryKey,
      queryFn: async () =>
        (
          await apiFetch<{ staff: TopStaffMember[] }>("admin/analytics/top-staff", {
            query: { period, limit: 3 },
          })
        ).staff,
    }),
    client.prefetchQuery({
      queryKey: lowStockQueryOptions().queryKey,
      queryFn: async () =>
        (await apiFetch<LowStockData>("admin/analytics/low-stock", { query: { limit: 10 } }))
          .products,
    }),
    client.prefetchQuery({
      queryKey: insightsQueryOptions("day").queryKey,
      queryFn: () =>
        apiFetch<DashboardInsights>("admin/analytics/insights", { query: { period: "day" } }),
    }),
    client.prefetchQuery({
      queryKey: recentOrdersQueryOptions().queryKey,
      queryFn: async () =>
        (
          await apiFetch<OrdersPage>("orders", {
            query: { status: "completed", page: 1, per_page: 5 },
          })
        ).orders,
    }),
  ]);
}
