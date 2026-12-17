import type { Metadata } from "next";
import { ProductsManager } from "@/components/admin/products/products-manager";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ low_stock?: string }>;
}) {
  const { low_stock } = await searchParams;

  return <ProductsManager initialLowStock={low_stock === "1"} />;
}
