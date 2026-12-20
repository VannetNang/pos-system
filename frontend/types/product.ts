import type { Pagination } from "./api";

export interface ProductCategory {
  id: number;
  name: string;
  slug: string;
}

export interface Product {
  id: number;
  name: string;
  barcode?: string | null;
  sku?: string | null;
  description: string | null;
  price: number;
  image_url: string | null;
  stock_quantity: number;
  is_low_stock: boolean;
  category_id: number | null;
  category: ProductCategory | null;
  created_at: string;
  updated_at: string;
}

export type ProductSort = "newest" | "name" | "price_asc" | "price_desc" | "stock_asc";

/** GET /products -> data */
export interface ProductsPage {
  products: Product[];
  pagination: Pagination;
}
