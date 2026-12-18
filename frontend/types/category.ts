export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  products_count?: number;
}

/** GET /categories -> data */
export interface CategoriesData {
  categories: Category[];
}

/** GET /admin/categories -> data */
export interface AdminCategory extends Category {
  products_count: number;
  total_units: number;
  total_stock_value: number;
}

export interface AdminCategoriesData {
  categories: AdminCategory[];
}
