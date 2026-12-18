"use client";

import { useEffect } from "react";
import { useCartStore } from "@/stores/cart-store";
import { useHeldOrdersStore } from "@/stores/held-orders-store";

/** Restores the cart (sessionStorage) and held orders (localStorage) after mount. */
export function CartHydrator() {
  useEffect(() => {
    void useCartStore.persist.rehydrate();
    void useHeldOrdersStore.persist.rehydrate();
  }, []);

  return null;
}
