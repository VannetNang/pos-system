"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { User } from "@/types/user";

const BRAND_SELECT_CLASS =
  "h-11 w-full cursor-pointer appearance-none rounded-lg border border-[#0d253f]/15 bg-white pl-3 pr-9 text-sm font-semibold text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

type MenuPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

/**
 * Searchable cashier picker shared by /admin/orders and /admin/shifts.
 * The menu portals to document.body so it floats over cards and never clips.
 */
export function CashierCombobox({
  cashiers,
  value,
  onChange,
}: {
  cashiers: User[];
  value: number | null;
  onChange: (userId: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const selected = cashiers.find((user) => user.id === value) ?? null;

  const updatePosition = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();

    if (!rect) return;

    // Keep the menu inside the viewport on narrow screens and flip it up near the bottom.
    const width = Math.min(Math.max(rect.width, 256), window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUp = spaceBelow < 260 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(160, Math.min(320, openUp ? spaceAbove : spaceBelow));
    const top = openUp ? Math.max(8, rect.top - maxHeight - 6) : rect.bottom + 6;

    setPosition({ top, left, width, maxHeight });
  }, []);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;

      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    function onScroll(event: Event) {
      if (menuRef.current?.contains(event.target as Node)) return;
      updatePosition();
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", onScroll, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, updatePosition]);

  const matches = useMemo(() => {
    const needle = term.trim().toLowerCase();

    return needle
      ? cashiers.filter((user) => user.name.toLowerCase().includes(needle))
      : cashiers;
  }, [cashiers, term]);

  function pick(userId: number | null) {
    onChange(userId);
    setTerm("");
    setOpen(false);
  }

  const menu =
    open && position && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
              zIndex: 50,
            }}
            className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
          >
            <div className="relative shrink-0 border-b border-slate-200 p-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />
              <input
                autoFocus
                type="search"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search cashier"
                aria-label="Search cashier"
                className="h-11 w-full rounded-lg border border-[#0d253f]/15 bg-white pl-9 pr-3 text-sm font-medium text-[#0d253f] outline-none focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
              />
            </div>
            <ul
              role="listbox"
              aria-label="Cashiers"
              className="min-h-0 flex-1 overflow-y-auto p-1"
            >
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={value === null}
                  onClick={() => pick(null)}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
                    value === null
                      ? "bg-[#4cc9f0]/20 text-[#0d253f]"
                      : "text-[#0d253f] hover:bg-[#f4f7fa]",
                  )}
                >
                  All cashiers
                  {value === null ? <Check className="size-4 text-[#0096c7]" aria-hidden /> : null}
                </button>
              </li>
              {matches.length === 0 ? (
                <li className="px-3 py-2 text-sm text-slate-500">No cashier found</li>
              ) : (
                matches.map((user) => (
                  <li key={user.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={value === user.id}
                      onClick={() => pick(user.id)}
                      className={cn(
                        "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
                        value === user.id
                          ? "bg-[#4cc9f0]/20 text-[#0d253f]"
                          : "text-[#0d253f] hover:bg-[#f4f7fa]",
                      )}
                    >
                      <span className="truncate">{user.name}</span>
                      {value === user.id ? (
                        <Check className="size-4 shrink-0 text-[#0096c7]" aria-hidden />
                      ) : null}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className="relative w-full sm:w-52 sm:shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Cashier"
        onClick={() => {
          if (open) {
            setTerm("");
            setOpen(false);
            return;
          }

          updatePosition();
          setOpen(true);
        }}
        className={cn(BRAND_SELECT_CLASS, "truncate pr-9 text-left")}
      >
        {selected ? selected.name : "All cashiers"}
      </button>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]"
        aria-hidden
      />

      {menu}
    </div>
  );
}
