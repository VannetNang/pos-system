"use client";

import { memo, useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PosProductGridSkeleton } from "@/components/shared/skeletons";
import { TouchKeyboard } from "@/components/pos/touch-keyboard";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatUsd } from "@/lib/format";
import {
  CATALOG_PAGE_SIZE,
  DEFAULT_CATALOG,
  categoriesQueryOptions,
  productsQueryOptions,
} from "@/lib/query/catalog";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import type { Product, ProductSort, ProductsPage } from "@/types/product";

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A-Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

const SELECT_CLASS =
  "h-11 cursor-pointer appearance-none rounded-lg border border-pos-line bg-pos-surface pl-3 pr-9 text-sm font-semibold text-pos-ink outline-none transition-colors hover:border-pos-secondary focus-visible:border-pos-secondary focus-visible:ring-2 focus-visible:ring-pos-secondary/30";

interface CatalogCardProps {
  product: Product;
  inCart: number;
  onAdd: (product: Product) => void;
}

const CatalogCard = memo(function CatalogCard({ product, inCart, onAdd }: CatalogCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const outOfStock = product.stock_quantity <= 0;
  const atLimit = !outOfStock && inCart >= product.stock_quantity;

  function handleAdd() {
    if (outOfStock) return;
    onAdd(product);
  }

  return (
    <div
      role="button"
      tabIndex={outOfStock ? -1 : 0}
      aria-disabled={outOfStock}
      aria-label={
        outOfStock
          ? `${product.name}, out of stock`
          : `Add ${product.name}, ${formatUsd(product.price)}`
      }
      onClick={handleAdd}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        handleAdd();
      }}
      className={cn(
        "group relative flex h-[250px] select-none flex-col overflow-hidden rounded-xl border bg-pos-surface text-left transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-secondary",
        outOfStock
          ? "cursor-not-allowed border-pos-line opacity-70"
          : "cursor-pointer border-pos-line hover:border-pos-secondary hover:shadow-md active:scale-[0.98]",
        inCart > 0 && !outOfStock && "border-[#0096c7] ring-1 ring-[#0096c7]/40",
      )}
    >
      <div
        className={cn(
          "relative h-40 w-full shrink-0 overflow-hidden bg-pos-canvas",
          outOfStock && "grayscale",
        )}
      >
        {product.image_url && !imageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-pos-muted/40">
            <ImageOff className="size-8" aria-hidden />
          </div>
        )}

        {inCart > 0 ? (
          <span className="absolute right-2 top-2 z-10 flex size-8 items-center justify-center rounded-full bg-[#0096c7] text-sm font-bold tabular-nums text-white shadow-sm">
            {inCart}
          </span>
        ) : null}

        {outOfStock ? (
          <span className="absolute left-2 top-2 z-10 rounded bg-pos-danger px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            Out of Stock
          </span>
        ) : (
          <span
            className={cn(
              "absolute bottom-2 left-2 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
              product.is_low_stock || atLimit
                ? "bg-[#fff4d6] text-[#946200]"
                : "bg-[#eaf7e4] text-[#2a7a00]",
            )}
          >
            {atLimit
              ? "Max in cart"
              : product.is_low_stock
                ? `Low: ${product.stock_quantity} left`
                : `${product.stock_quantity} in stock`}
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-2.5 pt-2">
        <p
          className={cn(
            "line-clamp-2 min-h-[2.6em] text-sm font-semibold leading-[1.3] text-pos-ink",
            outOfStock && "text-pos-muted",
          )}
        >
          {product.name}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pb-2.5 pt-1">
          <span className="text-base font-bold tabular-nums text-pos-ink">
            {formatUsd(product.price)}
          </span>
          <button
            type="button"
            disabled={outOfStock || atLimit}
            onClick={(event) => {
              event.stopPropagation();
              handleAdd();
            }}
            title={atLimit ? "Max stock already in cart" : undefined}
            aria-label={`Add ${product.name}`}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pos-secondary text-white transition-colors hover:bg-pos-accent hover:text-pos-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-secondary/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="size-4" strokeWidth={3} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
});

export function ProductCatalog() {
  const [searchInput, setSearchInput] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(DEFAULT_CATALOG.categoryId);
  const [sort, setSort] = useState<ProductSort>(DEFAULT_CATALOG.sort);
  const [page, setPage] = useState(DEFAULT_CATALOG.page);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [scanFlash, setScanFlash] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const scanningRef = useRef(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useDebouncedValue(searchInput.trim(), 300);

  const products = useQuery(
    productsQueryOptions({ search, categoryId, inStock: false, sort, page }),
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

  function updateSearch(value: string) {
    setSearchInput(value);
    setPage(1);
  }

  function closeKeyboard() {
    setKeyboardOpen(false);
    searchRef.current?.blur();
  }

  function flashScan() {
    setScanFlash(true);

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setScanFlash(false), 900);
  }

  /** USB barcode scanner: fast text + Enter -> exact barcode/SKU match auto-adds one unit. */
  async function handleScanEnter() {
    const code = searchInput.trim();

    if (!code || scanningRef.current) return;
    scanningRef.current = true;

    try {
      const result = await api<ProductsPage>("products", {
        query: { search: code, per_page: 50 },
      });
      const needle = code.toLowerCase();
      const match = result.products.find(
        (product) =>
          (product.barcode && product.barcode.toLowerCase() === needle) ||
          (product.sku && product.sku.toLowerCase() === needle),
      );

      if (!match) return;

      if (match.stock_quantity <= 0) {
        toast.warning(`${match.name} is out of stock.`);
      } else {
        const added = add(match);

        if (added === "max") {
          toast.warning(`Only ${match.stock_quantity} of ${match.name} in stock.`);
        } else {
          flashScan();
        }
      }

      setSearchInput("");
      setPage(1);
    } catch {
      // Keep the typed search when the lookup fails; the normal search still runs.
    } finally {
      scanningRef.current = false;
    }
  }

  const items = products.data?.products ?? [];
  const pagination = products.data?.pagination;

  return (
    <section aria-label="Menu catalog" className="flex min-w-0 flex-col gap-3 lg:min-h-0 lg:flex-1">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-pos-muted"
            aria-hidden
          />
          <input
            ref={searchRef}
            id="pos-search"
            type="search"
            value={searchInput}
            onChange={(event) => updateSearch(event.target.value)}
            onFocus={() => setKeyboardOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && searchInput.trim()) {
                event.preventDefault();
                void handleScanEnter();
                return;
              }

              if (event.key !== "Escape") return;

              // First Escape clears the text, the next one leaves the field.
              if (searchInput) changeFilter(setSearchInput, "");
              else {
                setKeyboardOpen(false);
                event.currentTarget.blur();
              }
            }}
            placeholder="Search products..."
            aria-label="Search products"
            className={cn(
              "h-11 w-full rounded-lg border bg-pos-surface pl-10 pr-10 text-sm text-pos-ink outline-none transition-colors placeholder:text-pos-muted/70 hover:border-pos-secondary/60 focus:border-pos-secondary focus:ring-2 focus:ring-pos-secondary/25 [&::-webkit-search-cancel-button]:hidden",
              scanFlash
                ? "border-[#38b000] ring-2 ring-[#4cc9f0]/70"
                : "border-pos-line",
            )}
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => changeFilter(setSearchInput, "")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-pos-muted hover:bg-pos-canvas hover:text-pos-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="relative ml-auto">
          <select
            value={sort}
            onChange={(event) => changeFilter(setSort, event.target.value as ProductSort)}
            aria-label="Sort products"
            className={SELECT_CLASS}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-pos-secondary"
            aria-hidden
          />
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Product categories"
        className="flex shrink-0 flex-nowrap items-center gap-2 overflow-x-auto pb-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={categoryId === null}
          onClick={() => changeFilter(setCategoryId, null)}
          className={cn(
            "h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
            categoryId === null
              ? "border-[#0d253f] bg-[#0d253f] text-white"
              : "border-pos-line bg-pos-surface text-pos-ink hover:border-[#4cc9f0] hover:bg-[#4cc9f0]/15",
          )}
        >
          All
        </button>
        {categories.isPending
          ? Array.from({ length: 4 }).map((_, index) => (
              <span
                key={index}
                className="h-9 w-20 shrink-0 animate-pulse rounded-full bg-slate-200/70"
                aria-hidden
              />
            ))
          : (categories.data ?? []).map((category) => (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={categoryId === category.id}
                onClick={() => changeFilter(setCategoryId, category.id)}
                className={cn(
                  "h-9 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors",
                  categoryId === category.id
                    ? "border-[#0d253f] bg-[#0d253f] text-white"
                    : "border-pos-line bg-pos-surface text-pos-ink hover:border-[#4cc9f0] hover:bg-[#4cc9f0]/15",
                )}
              >
                {category.name}
              </button>
            ))}
      </div>

      <div
        className={cn(
          "pos-scroll min-h-0 pr-1 lg:flex-1 lg:overflow-y-auto",
          products.isPlaceholderData && "opacity-70 transition-opacity",
        )}
      >
        {products.isError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-xl border border-pos-danger/40 bg-pos-surface p-8 text-center"
          >
            <AlertCircle className="size-8 text-pos-danger" aria-hidden />
            <p className="font-semibold text-pos-ink">Could not load products</p>
            <p className="text-sm text-pos-muted">{errorMessage(products.error)}</p>
            <Button
              onClick={() => void products.refetch()}
              className="h-11 bg-pos-secondary text-white hover:bg-[#007ea8]"
            >
              Try again
            </Button>
          </div>
        ) : products.isPending ? (
          <PosProductGridSkeleton count={CATALOG_PAGE_SIZE} />
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-pos-line bg-pos-surface p-12 text-center">
            <p className="font-semibold text-pos-ink">No products found</p>
            <p className="text-sm text-pos-muted">Try a different search or category.</p>
          </div>
        ) : (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(170px,1fr))]">
            {items.map((product) => (
              <CatalogCard
                key={product.id}
                product={product}
                inCart={quantities.get(product.id) ?? 0}
                onAdd={handleAdd}
              />
            ))}
          </div>
        )}
      </div>

      {pagination && pagination.last_page > 1 ? (
        <nav
          aria-label="Pagination"
          className="flex shrink-0 items-center justify-between rounded-lg border border-pos-line bg-pos-surface p-2"
        >
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            className="h-10 border-pos-line bg-transparent font-semibold text-pos-ink hover:border-pos-secondary hover:bg-pos-canvas hover:text-pos-ink"
          >
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </Button>

          <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-pos-ink">
            {products.isFetching ? <Loader2 className="size-4 animate-spin text-pos-secondary" aria-hidden /> : null}
            Page {pagination.current_page} of {pagination.last_page}
            <span className="hidden font-normal text-pos-muted sm:inline">
              ({pagination.total} items)
            </span>
          </span>

          <Button
            type="button"
            variant="outline"
            disabled={page >= pagination.last_page}
            onClick={() => setPage((current) => current + 1)}
            className="h-10 border-pos-line bg-transparent font-semibold text-pos-ink hover:border-pos-secondary hover:bg-pos-canvas hover:text-pos-ink"
          >
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      ) : null}

      {keyboardOpen ? (
        <TouchKeyboard
          value={searchInput}
          onChange={updateSearch}
          onDone={closeKeyboard}
          linkedRef={searchRef}
        />
      ) : null}
    </section>
  );
}
