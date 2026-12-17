"use client";

import { useEffect } from "react";
import { useCartStore } from "@/stores/cart-store";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;

  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/**
 * Register keyboard shortcuts (inactive while typing or while a modal is open):
 *  /      focus the product search
 *  + or = add one to the highlighted cart line
 *  - or _ remove one from it
 * Escape is handled where it belongs: Radix closes modals, the search field clears itself.
 */
export function PosShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTyping(event.target)) return;
      if (document.querySelector("[role=dialog]")) return;

      if (event.key === "/") {
        const search = document.getElementById("pos-search");

        if (search) {
          event.preventDefault();
          search.focus();
        }
        return;
      }

      const { lastTouched, increment, decrement } = useCartStore.getState();

      if (lastTouched === null) return;

      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        increment(lastTouched);
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        decrement(lastTouched);
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return null;
}
