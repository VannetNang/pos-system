import Link from "next/link";
import { DataTable } from "@/components/pos/admin/product/data-table";
import { columns } from "@/components/pos/admin/product/columns";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import RenderCard from "@/components/pos/admin/product/render-card";
import { AddProduct } from "@/components/pos/admin/product/add-product";
import { apiFetch } from "@/lib/api/server";
import type { ProductsPage } from "@/types/product";

const ProductPage = async () => {
  // The API caps per_page at 100. Full admin pagination arrives with the admin step.
  const { products: data } = await apiFetch<ProductsPage>("products", {
    query: { per_page: 100, sort: "newest" },
  });

  // Inventory value = what the stock on the shelf is worth (price x units)
  const totalSum = data.reduce((sum, product) => {
    return sum + Number(product.price) * product.stock_quantity;
  }, 0);

  const inventoryValue = `$${totalSum.toFixed(2)}`;

  // Calculate total low stocks
  const totalLowStocks = data.filter((product) => {
    return product.stock_quantity <= 20;
  });

  return (
    <div className="px-4 py-8 pr-14 bg-background text-foreground min-h-screen">
      {/* Breadcrumbs & Header */}
      <nav className="flex items-center space-x-2 mb-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/admin/dashboard">Home</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Products</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </nav>
      <div className="flex flex-col md:flex-row justify-between items-start mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Inventory Management
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage your product catalog, stock levels and pricing.
          </p>
        </div>

        <AddProduct />
      </div>

      {/* Render Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <RenderCard
          title="TOTAL PRODUCTS"
          value={data.length}
          category="product"
        />
        <RenderCard
          title="LOW STOCK ALERTS"
          value={totalLowStocks.length}
          category="stock"
        />
        <RenderCard
          title="INVENTORY VALUE"
          value={inventoryValue}
          category="inventory"
        />
      </div>

      {/* Products Table */}
      <div className="py-10">
        <DataTable columns={columns} data={data} />
      </div>
    </div>
  );
};

export default ProductPage;
