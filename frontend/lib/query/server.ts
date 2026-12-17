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
import { dailySummaryQueryOptions } from "@/lib/query/orders";
import type { CategoriesData } from "@/types/category";
import type { DailySummary } from "@/types/order";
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
