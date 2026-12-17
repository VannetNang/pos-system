"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/pos/product-card";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api/errors";
import {
  CATALOG_PAGE_SIZE,
  DEFAULT_CATALOG,
  categoriesQueryOptions,
  productsQueryOptions,
} from "@/lib/query/catalog";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import type { Product, ProductSort } from "@/types/product";

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A-Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

export function ProductCatalog() {
  const [searchInput, setSearchInput] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(DEFAULT_CATALOG.categoryId);
  const [inStock, setInStock] = useState(DEFAULT_CATALOG.inStock);
  const [sort, setSort] = useState<ProductSort>(DEFAULT_CATALOG.sort);
  const [page, setPage] = useState(DEFAULT_CATALOG.page);

  const search = useDebouncedValue(searchInput.trim(), 300);

  const products = useQuery(
    productsQueryOptions({ search, categoryId, inStock, sort, page }),
  );
  const categories = useQuery(categoriesQueryOptions());

  const lines = useCartStore((state) => state.lines);
  const add = useCartStore((state) => state.add);

  const quantities = useMemo(
    () => new Map(lines.map((line) => [line.product_id, line.quantity])),
    [lines],
  );

  const handleAdd = useCallback(
    (product: Product) => {
      const result = add(product);

      if (result === "max") {
        toast.warning(`Only ${product.stock_quantity} of ${product.name} in stock.`);
      }
    },
    [add],
  );

  function changeFilter<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setPage(1);
  }

  const items = products.data?.products ?? [];
  const pagination = products.data?.pagination;

  return (
    <section aria-label="Menu catalog" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-500"
            aria-hidden
          />
          <Input
            id="pos-search"
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;

              // First Escape clears the text, the next one leaves the field.
              if (searchInput) changeFilter(setSearchInput, "");
              else event.currentTarget.blur();
            }}
            placeholder="Search products  ( / )"
            aria-label="Search products"
            aria-keyshortcuts="/"
            className="h-12 border-2 border-slate-300 bg-white pl-10 pr-10 text-base"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => changeFilter(setSearchInput, "")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={inStock}
          onClick={() => changeFilter(setInStock, !inStock)}
          className={cn(
            "flex h-12 items-center gap-2 rounded-lg border-2 px-4 text-sm font-semibold transition-colors",
            inStock
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 bg-white text-slate-800 hover:border-slate-500",
          )}
        >
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded border-2 text-[11px]",
              inStock ? "border-white" : "border-slate-400",
            )}
            aria-hidden
          >
            {inStock ? "âœ“" : ""}
          </span>
          In Stock Only
        </button>

        <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span className="sr-only sm:not-sr-only">Sort</span>
          <select
            value={sort}
            onChange={(event) => changeFilter(setSort, event.target.value as ProductSort)}
            className="h-12 rounded-lg border-2 border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categories">
        {[{ id: null, name: "All" }, ...(categories.data ?? [])].map((category) => {
          const active = categoryId === category.id;

          return (
            <button
              key={category.id ?? "all"}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => changeFilter(setCategoryId, category.id)}
              className={cn(
                "h-11 shrink-0 rounded-full border-2 px-5 text-sm font-semibold transition-colors",
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:border-slate-500",
              )}
            >
              {category.name}
            </button>
          );
        })}
      </div>

      {products.isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-8 text-center text-red-950"
        >
          <AlertCircle className="size-8" aria-hidden />
          <p className="font-semibold">Could not load products</p>
          <p className="text-sm">{errorMessage(products.error)}</p>
          <Button onClick={() => void products.refetch()} className="h-11 bg-slate-900 text-white">
            Try again
          </Button>
        </div>
      ) : products.isPending ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: CATALOG_PAGE_SIZE }).map((_, index) => (
            <div key={index} className="h-56 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-12 text-center text-slate-600">
          <p className="font-semibold text-slate-900">No products found</p>
          <p className="text-sm">Try a different search or category.</p>
        </div>
      ) : (
        <div
          className={cn(
            "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5",
            products.isPlaceholderData && "opacity-60 transition-opacity",
          )}
        >
          {items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              inCart={quantities.get(product.id) ?? 0}
              onAdd={handleAdd}
            />
          ))}
        </div>
      )}

      {pagination && pagination.last_page > 1 ? (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-between rounded-xl border-2 border-slate-200 bg-white p-2"
        >
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </Button>

          <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-slate-800">
            {products.isFetching ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Page {pagination.current_page} of {pagination.last_page}
            <span className="hidden font-normal text-slate-600 sm:inline">
              ({pagination.total} items)
            </span>
          </span>

          <Button
            type="button"
            variant="outline"
            disabled={page >= pagination.last_page}
            onClick={() => setPage((current) => current + 1)}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
