import type { Pagination } from "./api";
import type { Product } from "./product";
import type { User } from "./user";

export type AnalyticsPeriod = "day" | "week" | "month";
export type TopPeriod = AnalyticsPeriod | "all";

export interface PeriodComparison {
  revenue: number;
  orders: number;
  average_order_value: number;
}

export interface PeriodStats {
  from: string;
  to: string;
  revenue: number;
  orders: number;
  average_order_value: number;
  previous?: PeriodComparison;
}

/** GET /admin/analytics/summary -> data */
export interface AnalyticsSummary {
  timezone: string;
  periods: Record<AnalyticsPeriod, PeriodStats>;
  totals: {
    revenue: number;
    orders: number;
    staff: number;
    products: number;
    low_stock_products: number;
    out_of_stock_products: number;
    inventory_value: number;
    low_stock_threshold: number;
  };
}

export interface PaymentSplit {
  orders: number;
  revenue: number;
}

export interface HourSalesPoint {
  hour: string;
  orders: number;
  revenue: number;
}

export interface CategorySharePoint {
  category_id: number | null;
  name: string;
  revenue: number;
  orders: number;
}

/** GET /admin/analytics/insights -> data */
export interface DashboardInsights {
  period: TopPeriod;
  payment_split: Record<"cash" | "khqr", PaymentSplit>;
  sales_by_hour: HourSalesPoint[];
  category_share: CategorySharePoint[];
}

export interface SalesPoint {
  date: string;
  revenue: number;
  orders: number;
}

/** GET /admin/analytics/sales-series -> data */
export interface SalesSeries {
  from: string;
  to: string;
  series: SalesPoint[];
}

export interface TopProduct {
  product_id: number;
  name: string;
  image_url: string | null;
  quantity_sold: number;
  revenue: number;
}

export interface TopCategory {
  category_id: number | null;
  name: string;
  quantity_sold: number;
  revenue: number;
}

export interface TopStaffMember {
  user_id: number;
  name: string;
  email: string;
  orders: number;
  revenue: number;
}

/** GET /users -> data */
export interface UsersPage {
  users: User[];
  pagination: Pagination;
}

export type StaffPerformanceRange = "week" | "month" | "all";

export interface StaffPerformanceEntry {
  user_id: number;
  name: string;
  email: string;
  role: "staff" | "admin";
  is_active: boolean;
  orders: number;
  revenue: number;
  average_order_value: number;
}

/** GET /admin/analytics/staff-performance -> data */
export interface StaffPerformanceData {
  range: StaffPerformanceRange;
  staff: StaffPerformanceEntry[];
  counts: {
    total: number;
    active: number;
    cashiers: number;
    admins: number;
  };
}

/** GET /admin/analytics/low-stock -> data */
export interface LowStockData {
  products: Product[];
}
