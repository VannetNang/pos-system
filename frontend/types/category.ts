export interface Category {
  id: number;
  name: string;
  slug: string;
  products_count?: number;
}

/** GET /categories -> data */
export interface CategoriesData {
  categories: Category[];
}
