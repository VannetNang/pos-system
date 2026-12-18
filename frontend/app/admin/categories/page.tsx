import type { Metadata } from "next";
import { CategoriesManagerPage } from "@/components/admin/categories/categories-manager-page";

export const metadata: Metadata = { title: "Categories" };

export default function AdminCategoriesPage() {
  return <CategoriesManagerPage />;
}
