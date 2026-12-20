"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { previewTotals, type Totals } from "@/lib/money";
import type { CheckoutItem, StockShortage } from "@/types/order";
import type { Product } from "@/types/product";

export interface CartLine {
  product_id: number;
  name: string;
  price: number;
  image_url: string | null;
  /** Stock known when the line was added / last synced; caps the quantity. */
  stock_quantity: number;
  quantity: number;
}

export type AddResult = "added" | "max" | "out_of_stock";

interface CartState {
  lines: CartLine[];
  /** product_id -> shortage reported by the last failed checkout (422). */
  shortages: Record<number, StockShortage>;
  /** The line the cashier touched last: the target of the +/- keyboard shortcuts and the row highlight. */
  lastTouched: number | null;

  add: (product: Product) => AddResult;
  increment: (productId: number) => void;
  decrement: (productId: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
  /** Replaces the cart with saved lines (used when resuming a held order). */
  setLines: (lines: CartLine[]) => void;
  /** Takes authoritative price/stock from a quote, so the cart never keeps a stale price. */
  syncFromQuote: (items: { product_id: number; price: number; stock_quantity: number }[]) => void;
  /** Applies a 422 INSUFFICIENT_STOCK answer: caps quantities, drops sold-out lines, remembers the shortages. */
  applyShortages: (shortages: StockShortage[]) => void;
  dismissShortages: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      shortages: {},
      lastTouched: null,

      add: (product) => {
        if (product.stock_quantity <= 0) return "out_of_stock";

        const existing = get().lines.find((line) => line.product_id === product.id);

        if (existing && existing.quantity >= product.stock_quantity) return "max";

        set((state) => ({
          shortages: {},
          lastTouched: product.id,
          lines: existing
            ? state.lines.map((line) =>
                line.product_id === product.id
                  ? {
                      ...line,
                      price: product.price,
                      stock_quantity: product.stock_quantity,
                      quantity: line.quantity + 1,
                    }
                  : line,
              )
            : [
                ...state.lines,
                {
                  product_id: product.id,
                  name: product.name,
                  price: product.price,
                  image_url: product.image_url,
                  stock_quantity: product.stock_quantity,
                  quantity: 1,
                },
              ],
        }));

        return "added";
      },

      increment: (productId) =>
        set((state) => ({
          shortages: {},
          lastTouched: productId,
          lines: state.lines.map((line) =>
            line.product_id === productId && line.quantity < line.stock_quantity
              ? { ...line, quantity: line.quantity + 1 }
              : line,
          ),
        })),

      decrement: (productId) =>
        set((state) => {
          const lines = state.lines
            .map((line) =>
              line.product_id === productId ? { ...line, quantity: line.quantity - 1 } : line,
            )
            .filter((line) => line.quantity > 0);

          return {
            shortages: {},
            lines,
            lastTouched: lines.some((line) => line.product_id === productId) ? productId : null,
          };
        }),

      remove: (productId) =>
        set((state) => ({
          shortages: {},
          lastTouched: state.lastTouched === productId ? null : state.lastTouched,
          lines: state.lines.filter((line) => line.product_id !== productId),
        })),

      clear: () => set({ lines: [], shortages: {}, lastTouched: null }),

      setLines: (lines) =>
        set({
          lines: lines.map((line) => ({ ...line })),
          shortages: {},
          lastTouched: lines.length > 0 ? lines[lines.length - 1].product_id : null,
        }),

      syncFromQuote: (items) =>
        set((state) => {
          const byId = new Map(items.map((item) => [item.product_id, item]));

          return {
            lines: state.lines.map((line) => {
              const fresh = byId.get(line.product_id);

              return fresh
                ? {
                    ...line,
                    price: fresh.price,
                    stock_quantity: fresh.stock_quantity,
                    quantity: Math.min(line.quantity, Math.max(fresh.stock_quantity, 1)),
                  }
                : line;
            }),
          };
        }),

      applyShortages: (shortages) =>
        set((state) => {
          const byId = Object.fromEntries(
            shortages.map((shortage) => [shortage.product_id, shortage]),
          ) as Record<number, StockShortage>;

          return {
            shortages: byId,
            lines: state.lines
              .map((line) => {
                const shortage = byId[line.product_id];

                return shortage
                  ? {
                      ...line,
                      stock_quantity: shortage.available,
                      quantity: Math.min(line.quantity, shortage.available),
                    }
                  : line;
              })
              .filter((line) => line.quantity > 0),
          };
        }),

      dismissShortages: () => set({ shortages: {} }),
    }),
    {
      name: "pos-cart",
      // Per tab and gone when the tab closes. Never holds tokens.
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ lines: state.lines }),
      // Rehydrated on the client after mount (see CartHydrator) to avoid SSR mismatches.
      skipHydration: true,
    },
  ),
);

export function selectItemCount(state: CartState): number {
  return state.lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function selectCheckoutItems(lines: CartLine[]): CheckoutItem[] {
  return lines.map((line) => ({ product_id: line.product_id, quantity: line.quantity }));
}

export function selectTotals(lines: CartLine[], taxRatePercent?: number): Totals {
  return previewTotals(lines, taxRatePercent);
}
