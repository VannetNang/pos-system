"use client";

import { memo, useState } from "react";
import { ImageOff } from "lucide-react";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

interface ProductCardProps {
  product: Product;
  /** Units of this product already in the cart. */
  inCart: number;
  onAdd: (product: Product) => void;
}

function ProductCardBase({ product, inCart, onAdd }: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const outOfStock = product.stock_quantity <= 0;
  const atLimit = !outOfStock && inCart >= product.stock_quantity;

  return (
    <button
      type="button"
      disabled={outOfStock}
      onClick={() => onAdd(product)}
      aria-label={
        outOfStock
          ? `${product.name}, out of stock`
          : `Add ${product.name}, ${formatUsd(product.price)}`
      }
      className={cn(
        "group relative flex min-h-56 flex-col overflow-hidden rounded-xl border-2 bg-white text-left transition",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400",
        outOfStock
          ? "cursor-not-allowed border-slate-200 opacity-60"
          : "border-slate-200 hover:border-slate-900 active:scale-[0.98]",
        inCart > 0 && !outOfStock && "border-slate-900",
      )}
    >
      <div className="relative aspect-4/3 w-full bg-slate-100">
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
          <div className="flex size-full items-center justify-center text-slate-400">
            <ImageOff className="size-8" aria-hidden />
          </div>
        )}

        {inCart > 0 ? (
          <span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-slate-900 text-sm font-bold tabular-nums text-white">
            {inCart}
          </span>
        ) : null}

        {outOfStock ? (
          <span className="absolute inset-x-0 bottom-0 bg-red-700 py-1 text-center text-xs font-bold uppercase tracking-wide text-white">
            Out of Stock
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="line-clamp-2 text-[15px] font-semibold leading-tight text-slate-900">
          {product.name}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {product.category ? (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {product.category.name}
            </span>
          ) : null}

          {!outOfStock ? (
            <span
              className={cn(
                "rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums",
                product.is_low_stock
                  ? "bg-amber-100 text-amber-900"
                  : "bg-emerald-100 text-emerald-900",
              )}
            >
              {atLimit
                ? "Max in cart"
                : product.is_low_stock
                  ? `Low: ${product.stock_quantity} left`
                  : `${product.stock_quantity} in stock`}
            </span>
          ) : null}
        </div>

        <p className="text-lg font-bold tabular-nums text-slate-900">
          {formatUsd(product.price)}
        </p>
      </div>
    </button>
  );
}

export const ProductCard = memo(ProductCardBase);
