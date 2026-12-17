import type { QueryClient } from "@tanstack/react-query";
import { ADMIN_KEY } from "@/lib/query/admin";

/** After a product or category write: refresh admin tables, the POS catalog and the dashboard. */
export async function invalidateCatalog(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
    queryClient.invalidateQueries({ queryKey: ["products"] }),
    queryClient.invalidateQueries({ queryKey: ["categories"] }),
    queryClient.invalidateQueries({ queryKey: [ADMIN_KEY] }),
  ]);
}
