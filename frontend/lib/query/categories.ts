import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { AdminCategoriesData } from "@/types/category";

/** GET /admin/categories: categories with products count and stock totals. */
export function adminCategoriesQueryOptions() {
  return queryOptions({
    queryKey: ["admin-categories"] as const,
    queryFn: async ({ signal }) =>
      (await api<AdminCategoriesData>("admin/categories", { signal })).categories,
  });
}
