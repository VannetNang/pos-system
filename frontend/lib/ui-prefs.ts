"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The only things we ever put in localStorage: harmless UI preferences.
 * Never tokens, user objects or anything about a customer or an order.
 */
export type ReceiptFormat = "thermal" | "a4";

const RECEIPT_FORMAT_KEY = "pos-receipt-format";
const CHANGE_EVENT = "pos-ui-prefs-change";

function readReceiptFormat(): ReceiptFormat {
  try {
    return window.localStorage.getItem(RECEIPT_FORMAT_KEY) === "a4" ? "a4" : "thermal";
  } catch {
    return "thermal";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useReceiptFormat(): [ReceiptFormat, (format: ReceiptFormat) => void] {
  const format = useSyncExternalStore<ReceiptFormat>(subscribe, readReceiptFormat, () => "thermal");

  const setFormat = useCallback((next: ReceiptFormat) => {
    try {
      window.localStorage.setItem(RECEIPT_FORMAT_KEY, next);
    } catch {
      // Storage can be blocked (private mode): the choice then lasts until reload only.
    }

    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [format, setFormat];
}
