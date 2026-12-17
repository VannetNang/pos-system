import type { Pagination } from "./api";
import type { Product } from "./product";
import type { User } from "./user";

export type AnalyticsPeriod = "day" | "week" | "month";
export type TopPeriod = AnalyticsPeriod | "all";

export interface PeriodStats {
  from: string;
  to: string;
  revenue: number;
  orders: number;
  average_order_value: number;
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
    inventory_value: number;
    low_stock_threshold: number;
  };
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

/** GET /admin/analytics/low-stock -> data */
export interface LowStockData {
  products: Product[];
}
