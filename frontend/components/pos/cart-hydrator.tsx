"use client";

import { useEffect } from "react";
import { useCartStore } from "@/stores/cart-store";

/** Restores the cart from sessionStorage after mount (the store uses skipHydration). */
export function CartHydrator() {
  useEffect(() => {
    void useCartStore.persist.rehydrate();
  }, []);

  return null;
}
