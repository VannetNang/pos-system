import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { QueryValue } from "@/lib/api/query-string";
import type { ActiveShiftData, ShiftDetail, ShiftsPage, ShiftStatus } from "@/types/shift";

export const SHIFTS_PAGE_SIZE = 15;

export interface ShiftFilter {
  userId: number | null;
  status: ShiftStatus | "all";
  /** Y-m-d, or "" for any day. */
  date: string;
  /** Inclusive Y-m-d range start, or "". */
  from: string;
  /** Inclusive Y-m-d range end, or "". */
  to: string;
  page: number;
}

export function shiftsQuery(filter: ShiftFilter): Record<string, QueryValue> {
  return {
    user_id: filter.userId ?? undefined,
    status: filter.status === "all" ? undefined : filter.status,
    date: filter.date || undefined,
    from: filter.from || undefined,
    to: filter.to || undefined,
    page: filter.page,
    per_page: SHIFTS_PAGE_SIZE,
  };
}

export function shiftsQueryOptions(filter: ShiftFilter) {
  return queryOptions({
    queryKey: ["shifts", shiftsQuery(filter)] as const,
    queryFn: ({ signal }) => api<ShiftsPage>("admin/shifts", { query: shiftsQuery(filter), signal }),
    placeholderData: keepPreviousData,
  });
}

/** GET /shifts/active: open shift + latest shift for the signed-in user. */
export function activeShiftQueryOptions() {
  return queryOptions({
    queryKey: ["shift", "active"] as const,
    queryFn: ({ signal }) => api<ActiveShiftData>("shifts/active", { signal }),
    staleTime: 30_000,
  });
}

export function shiftDetailQueryOptions(id: number) {
  return queryOptions({
    queryKey: ["shift", id] as const,
    queryFn: async ({ signal }) =>
      (await api<{ shift: ShiftDetail }>(`admin/shifts/${id}`, { signal })).shift,
  });
}
