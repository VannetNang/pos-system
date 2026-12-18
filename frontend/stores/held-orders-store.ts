"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine } from "@/stores/cart-store";

export interface HeldOrder {
  id: string;
  /** Short label such as "2 items · 11:46 AM". */
  label: string;
  held_at: string;
  item_count: number;
  lines: CartLine[];
}

interface HeldOrdersState {
  held: HeldOrder[];
  hold: (lines: CartLine[]) => void;
  discard: (id: string) => void;
  remove: (id: string) => void;
}

function shortTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export const useHeldOrdersStore = create<HeldOrdersState>()(
  persist(
    (set) => ({
      held: [],

      hold: (lines) => {
        if (lines.length === 0) return;

        const now = new Date();
        const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
        const entry: HeldOrder = {
          id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
          label: `${itemCount} ${itemCount === 1 ? "item" : "items"} \u00b7 ${shortTime(now)}`,
          held_at: now.toISOString(),
          item_count: itemCount,
          lines: lines.map((line) => ({ ...line })),
        };

        set((state) => ({ held: [entry, ...state.held] }));
      },

      discard: (id) => set((state) => ({ held: state.held.filter((order) => order.id !== id) })),
      remove: (id) => set((state) => ({ held: state.held.filter((order) => order.id !== id) })),
    }),
    {
      name: "pos-held-orders",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
