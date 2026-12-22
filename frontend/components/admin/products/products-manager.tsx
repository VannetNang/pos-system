"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Search, Tags, Trash2, ImageOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoriesManager } from "@/components/admin/products/categories-manager";
import { DeleteProductDialog } from "@/components/admin/products/delete-product-dialog";
import { ProductFormDialog } from "@/components/admin/products/product-form-dialog";
import { ErrorBox, PageShell, Pager, inputClass, primaryButton, selectClass } from "@/components/admin/common";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatUsd } from "@/lib/format";
import { adminProductsQueryOptions, summaryQueryOptions } from "@/lib/query/admin";
import { categoriesQueryOptions } from "@/lib/query/catalog";
import { cn } from "@/lib/utils";
import type { Product, ProductSort } from "@/types/product";

const SORTS: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A-Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "stock_asc", label: "Stock: lowest first" },
];

type Dialogs =
  | { kind: "create" }
  | { kind: "edit"; product: Product }
  | { kind: "delete"; product: Product }
  | { kind: "categories" }
  | null;

function Stat({ label, value, tone, loading }: { label: string; value: string; tone?: "warning"; loading?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-xl border-2 p-4",
        tone === "warning" ? "border-[#ffd166] bg-[#ffd166]/20" : "border-slate-200 bg-white",
      )}
    >
      <p className="text-sm font-semibold text-slate-600">{label}</p>
      {loading ? (
        <Skeleton className="mt-1.5 h-8 w-24" />
      ) : (
        <p className="text-2xl font-extrabold tabular-nums text-[#0d253f]">{value}</p>
      )}
    </div>
  );
}

function ProductRowsSkeleton() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, index) => (
        <tr key={index} className="border-t border-slate-200">
          <td className="px-4 py-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-12 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
            </div>
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-24" />
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-4 w-16" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-5 w-20 rounded-md" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end gap-2">
              <Skeleton className="h-10 w-20 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

export function ProductsManager({
  initialLowStock,
  initialCategoryId = null,
}: {
  initialLowStock: boolean;
  initialCategoryId?: number | null;
}) {
  const [searchInput, setSearchInput] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(initialCategoryId);
  const [lowStock, setLowStock] = useState(initialLowStock);
  const [sort, setSort] = useState<ProductSort>(initialLowStock ? "stock_asc" : "newest");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialogs>(null);

  const search = useDebouncedValue(searchInput.trim(), 300);
  const products = useQuery(adminProductsQueryOptions({ search, categoryId, lowStock, sort, page }));
  const categories = useQuery(categoriesQueryOptions());
  const summary = useQuery(summaryQueryOptions());

  const rows = products.data?.products ?? [];
  const totals = summary.data?.totals;
  const showSkeleton = products.isPending || products.isPlaceholderData;

  return (
    <PageShell
      title="Products"
      description="Manage your catalog, prices and stock levels."
      actions={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDialog({ kind: "categories" })}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            <Tags className="size-4" aria-hidden /> Categories
          </Button>
          <Button
            type="button"
            onClick={() => setDialog({ kind: "create" })}
            className={primaryButton}
          >
            <Plus className="size-4" aria-hidden /> Add product
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy={summary.isPending}>
        <Stat label="Total products" value={totals ? String(totals.products) : "-"} loading={summary.isPending} />
        <Stat
          label="Low stock"
          value={totals ? String(totals.low_stock_products) : "-"}
          tone={totals && totals.low_stock_products > 0 ? "warning" : undefined}
          loading={summary.isPending}
        />
        <div className="sm:col-span-2 lg:col-span-1">
          <Stat label="Inventory value" value={totals ? formatUsd(totals.inventory_value) : "-"} loading={summary.isPending} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-500" aria-hidden />
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
            placeholder="Search products"
            aria-label="Search products"
            className={cn(inputClass, "pl-10")}
          />
        </div>

        <select
          aria-label="Category"
          value={categoryId ?? ""}
          onChange={(event) => {
            setCategoryId(event.target.value === "" ? null : Number(event.target.value));
            setPage(1);
          }}
          className={cn(selectClass, "w-full sm:w-auto")}
        >
          <option value="">All categories</option>
          {(categories.data ?? []).map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort"
          value={sort}
          onChange={(event) => {
            setSort(event.target.value as ProductSort);
            setPage(1);
          }}
          className={cn(selectClass, "w-full sm:w-auto")}
        >
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          role="switch"
          aria-checked={lowStock}
          onClick={() => {
            setLowStock((current) => !current);
            setPage(1);
          }}
          className={cn(
            "flex h-11 w-full items-center justify-center gap-2 rounded-lg border-2 px-4 text-sm font-semibold transition-colors sm:w-auto",
            lowStock
              ? "border-[#ffd166] bg-[#ffd166]/30 text-[#3d2c00]"
              : "border-slate-300 bg-white text-[#0d253f] hover:border-[#0096c7]",
          )}
        >
          Low stock only
          {lowStock ? <X className="size-4" aria-hidden /> : null}
        </button>
      </div>

      {products.isError ? <ErrorBox error={products.error} onRetry={() => void products.refetch()} /> : null}

      <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-xl border-2 border-slate-200 bg-white">
        <table className="w-full min-w-180 text-left text-sm" aria-busy={showSkeleton}>
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {showSkeleton ? (
              <ProductRowsSkeleton />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-10 text-center text-slate-600">
                  No products match these filters.
                </td>
              </tr>
            ) : (
              rows.map((product) => (
                                  <tr key={product.id} className="text-[#0d253f] transition-colors hover:bg-[#f4f7fa]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">
                        {product.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.image_url} alt="" className="size-full object-cover" />
                        ) : (
                          <ImageOff className="size-5" aria-hidden />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold">{product.name}</p>
                        {product.description ? (
                          <p className="line-clamp-1 max-w-64 text-xs text-slate-600">{product.description}</p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{product.category?.name ?? <span className="text-slate-500">None</span>}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatUsd(product.price)}</td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 text-xs font-bold tabular-nums",
                        product.stock_quantity === 0
                          ? "bg-[#d90429]/15 text-[#a3001f]"
                          : product.is_low_stock
                            ? "bg-[#ffd166] text-[#3d2c00]"
                            : "bg-[#38b000]/15 text-[#1e5c00]",
                      )}
                    >
                      {product.stock_quantity === 0 ? "Out of stock" : `${product.stock_quantity} units`}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`Edit ${product.name}`}
                        onClick={() => setDialog({ kind: "edit", product })}
                        className="h-10 border-2 border-slate-300 font-semibold"
                      >
                        <Pencil className="size-4" aria-hidden /> Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => setDialog({ kind: "delete", product })}
                        className="h-10 border-2 border-slate-300 text-[#d90429] hover:bg-[#d90429]/10"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager pagination={products.data?.pagination} fetching={products.isFetching} onPage={setPage} noun="products" />

      {dialog?.kind === "create" ? <ProductFormDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "edit" ? <ProductFormDialog product={dialog.product} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "delete" ? <DeleteProductDialog product={dialog.product} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "categories" ? <CategoriesManager onClose={() => setDialog(null)} /> : null}
    </PageShell>
  );
}
