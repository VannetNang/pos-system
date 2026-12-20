import type { Pagination } from "./api";
import type { Order } from "./order";

export type ShiftStatus = "open" | "closed";

export interface Shift {
  id: number;
  user_id: number;
  cashier: { id: number; name: string } | null;
  opened_at: string;
  closed_at: string | null;
  opening_cash_usd: number;
  opening_cash_khr: number;
  expected_cash_usd: number;
  actual_cash_usd: number | null;
  variance_usd: number | null;
  total_orders: number;
  total_sales_usd: number;
  total_khqr_usd: number;
  notes: string | null;
  status: ShiftStatus;
}

/** GET /admin/shifts/{shift} -> data.shift */
export interface ShiftDetail extends Shift {
  orders: Order[];
}

/** GET /shifts/active -> data */
export interface ActiveShiftData {
  has_open_shift: boolean;
  shift: Shift | null;
  latest_shift: Shift | null;
}

export interface ShiftsSummary {
  active_shifts: number;
  closed_shifts: number;
  total_cash_variance: number;
  total_sales_usd: number;
}

/** GET /admin/shifts -> data */
export interface ShiftsPage {
  shifts: Shift[];
  pagination: Pagination;
  summary: ShiftsSummary;
}
