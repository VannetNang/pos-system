import type { Metadata } from "next";
import { ProductsManager } from "@/components/admin/products/products-manager";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ low_stock?: string; category?: string }>;
}) {
  const { low_stock, category } = await searchParams;
  const parsedCategory = Number(category);
  const initialCategoryId = Number.isInteger(parsedCategory) && parsedCategory > 0 ? parsedCategory : null;

  return <ProductsManager initialLowStock={low_stock === "1"} initialCategoryId={initialCategoryId} />;
}
