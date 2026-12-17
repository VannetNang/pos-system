import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { QueryValue } from "@/lib/api/query-string";
import type { CategoriesData } from "@/types/category";
import type { ProductSort, ProductsPage } from "@/types/product";

export const CATALOG_PAGE_SIZE = 10;

export interface CatalogParams {
  search: string;
  categoryId: number | null;
  inStock: boolean;
  sort: ProductSort;
  page: number;
}

export const DEFAULT_CATALOG: CatalogParams = {
  search: "",
  categoryId: null,
  inStock: false,
  sort: "newest",
  page: 1,
};

/** Laravel query string for a catalog state (used by the server prefetch too). */
export function catalogQuery(params: CatalogParams): Record<string, QueryValue> {
  return {
    search: params.search.trim() || undefined,
    category_id: params.categoryId ?? undefined,
    in_stock: params.inStock ? true : undefined,
    sort: params.sort,
    page: params.page,
    per_page: CATALOG_PAGE_SIZE,
  };
}

export const categoriesQueryKey = ["categories"] as const;

export function productsQueryKey(params: CatalogParams) {
  return ["products", catalogQuery(params)] as const;
}

export function categoriesQueryOptions() {
  return queryOptions({
    queryKey: categoriesQueryKey,
    queryFn: async ({ signal }) =>
      (await api<CategoriesData>("categories", { signal })).categories,
    staleTime: 5 * 60_000,
  });
}

export function productsQueryOptions(params: CatalogParams) {
  return queryOptions({
    queryKey: productsQueryKey(params),
    queryFn: ({ signal }) =>
      api<ProductsPage>("products", { query: catalogQuery(params), signal }),
    placeholderData: keepPreviousData,
  });
}
