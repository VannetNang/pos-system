import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { QueryValue } from "@/lib/api/query-string";
import type {
  AnalyticsSummary,
  LowStockData,
  SalesSeries,
  TopCategory,
  TopPeriod,
  TopProduct,
  TopStaffMember,
  UsersPage,
} from "@/types/admin";
import type { ProductSort, ProductsPage } from "@/types/product";

export const ADMIN_PRODUCTS_PAGE_SIZE = 15;
export const STAFF_PAGE_SIZE = 15;

/** Everything analytics-related starts with this key, so one invalidation refreshes the dashboard. */
export const ADMIN_KEY = "admin" as const;

export function summaryQueryOptions() {
  return queryOptions({
    queryKey: [ADMIN_KEY, "summary"] as const,
    queryFn: ({ signal }) => api<AnalyticsSummary>("admin/analytics/summary", { signal }),
    refetchInterval: 60_000,
  });
}

export type DateRange = {
  from: string;
  to: string;
};

export function salesSeriesQueryOptions(range: DateRange) {
  return queryOptions({
    queryKey: [ADMIN_KEY, "sales-series", range.from, range.to] as const,
    queryFn: ({ signal }) =>
      api<SalesSeries>("admin/analytics/sales-series", { query: range, signal }),
    placeholderData: keepPreviousData,
  });
}

export function topProductsQueryOptions(period: TopPeriod) {
  return queryOptions({
    queryKey: [ADMIN_KEY, "top-products", period] as const,
    queryFn: async ({ signal }) =>
      (
        await api<{ products: TopProduct[] }>("admin/analytics/top-products", {
          query: { period, limit: 5 },
          signal,
        })
      ).products,
    placeholderData: keepPreviousData,
  });
}

export function topCategoriesQueryOptions(period: TopPeriod) {
  return queryOptions({
    queryKey: [ADMIN_KEY, "top-categories", period] as const,
    queryFn: async ({ signal }) =>
      (
        await api<{ categories: TopCategory[] }>("admin/analytics/top-categories", {
          query: { period, limit: 5 },
          signal,
        })
      ).categories,
    placeholderData: keepPreviousData,
  });
}

export function topStaffQueryOptions(period: TopPeriod) {
  return queryOptions({
    queryKey: [ADMIN_KEY, "top-staff", period] as const,
    queryFn: async ({ signal }) =>
      (
        await api<{ staff: TopStaffMember[] }>("admin/analytics/top-staff", {
          query: { period, limit: 3 },
          signal,
        })
      ).staff,
    placeholderData: keepPreviousData,
  });
}

export function lowStockQueryOptions() {
  return queryOptions({
    queryKey: [ADMIN_KEY, "low-stock"] as const,
    queryFn: async ({ signal }) =>
      (await api<LowStockData>("admin/analytics/low-stock", { query: { limit: 10 }, signal }))
        .products,
  });
}

export interface AdminProductsFilter {
  search: string;
  categoryId: number | null;
  lowStock: boolean;
  sort: ProductSort;
  page: number;
}

export function adminProductsQuery(filter: AdminProductsFilter): Record<string, QueryValue> {
  return {
    search: filter.search.trim() || undefined,
    category_id: filter.categoryId ?? undefined,
    low_stock: filter.lowStock ? true : undefined,
    sort: filter.sort,
    page: filter.page,
    per_page: ADMIN_PRODUCTS_PAGE_SIZE,
  };
}

export function adminProductsQueryOptions(filter: AdminProductsFilter) {
  return queryOptions({
    queryKey: ["admin-products", adminProductsQuery(filter)] as const,
    queryFn: ({ signal }) =>
      api<ProductsPage>("products", { query: adminProductsQuery(filter), signal }),
    placeholderData: keepPreviousData,
  });
}

export interface StaffFilter {
  role: "staff" | "admin" | "all";
  active: "all" | "active" | "inactive";
  search: string;
  page: number;
}

export function staffQuery(filter: StaffFilter): Record<string, QueryValue> {
  return {
    role: filter.role,
    is_active: filter.active === "all" ? undefined : filter.active === "active",
    search: filter.search.trim() || undefined,
    page: filter.page,
    per_page: STAFF_PAGE_SIZE,
  };
}

export function staffQueryOptions(filter: StaffFilter) {
  return queryOptions({
    queryKey: ["users", staffQuery(filter)] as const,
    queryFn: ({ signal }) => api<UsersPage>("users", { query: staffQuery(filter), signal }),
    placeholderData: keepPreviousData,
  });
}

/** Every account (staff and admins) for the cashier filter on the admin orders page. */
export function cashierOptionsQueryOptions() {
  return queryOptions({
    queryKey: ["users", "options"] as const,
    queryFn: async ({ signal }) =>
      (await api<UsersPage>("users", { query: { role: "all", per_page: 100 }, signal })).users,
    staleTime: 60_000,
  });
}
