import type { Pagination } from "./api";

export type OrderStatus = "pending" | "completed" | "cancelled";
export type PaymentMethod = "cash" | "khqr";

export interface OrderItem {
  product_id: number;
  name: string | null;
  image_url: string | null;
  quantity: number;
  price_at_sale: number;
  line_total: number;
}

export interface Order {
  id: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  sub_total_price: number;
  tax_rate: number;
  tax_amount: number;
  total_price: number;
  total_khr: number | null;
  exchange_rate: number | null;
  cash_tendered: number | null;
  change_due: number | null;
  /** only while a KHQR order is pending */
  md5: string | null;
  qr_payload: string | null;
  expires_at: string | null;
  paid_at: string | null;
  created_at: string;
  cashier?: { id: number; name: string };
  items?: OrderItem[];
}

/** One cart line as sent to every quote / checkout endpoint. Never send prices. */
export interface CheckoutItem {
  product_id: number;
  quantity: number;
}

/** POST /orders/quote -> data */
export interface QuoteItem {
  product_id: number;
  name: string;
  image_url: string | null;
  quantity: number;
  price: number;
  line_total: number;
  stock_quantity: number;
}

export interface Quote {
  items: QuoteItem[];
  sub_total_price: number;
  tax_rate: number;
  tax_amount: number;
  total_price: number;
  total_khr: number;
  exchange_rate: number;
}

/** 422 INSUFFICIENT_STOCK -> data.items[] */
export interface StockShortage {
  product_id: number;
  product_name: string;
  requested: number;
  available: number;
}

/** POST /orders/checkout/cash -> data */
export interface CashCheckoutResult {
  order: Order;
}

/** POST /orders/checkout/qr -> data */
export interface QrCheckoutResult {
  order: Order;
  qr: string;
  md5: string;
  amount_khr: number;
  expires_at: string;
}

/** GET /orders/{id} -> data */
export interface OrderResult {
  order: Order;
}

/** POST /orders/checkout/qr/cancel -> data */
export interface CancelQrResult {
  order: Order;
}

/** Totals for every order matching the active filters (not just the current page). */
export interface OrdersSummary {
  revenue: number;
  orders_count: number;
  average_order_value: number;
  by_method: Record<PaymentMethod, MethodTotals>;
}

/** GET /orders -> data */
export interface OrdersPage {
  orders: Order[];
  pagination: Pagination;
  summary?: OrdersSummary;
}

export interface MethodTotals {
  orders: number;
  revenue: number;
}

/** GET /orders/daily-summary -> data */
export interface DailySummary {
  date: string;
  timezone: string;
  cashier: { id: number; name: string };
  total_revenue: number;
  orders_count: number;
  average_order_value: number;
  by_method: Record<PaymentMethod, MethodTotals>;
  recent_orders: Order[];
}
