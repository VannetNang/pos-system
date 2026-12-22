"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { summaryQueryOptions } from "@/lib/query/admin";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "sales-trend", label: "Sales Trend" },
  { id: "insights", label: "Insights" },
  { id: "top-performers", label: "Top Performers" },
  { id: "recent-orders", label: "Recent Orders" },
  { id: "low-stock", label: "Low Stock" },
] as const;

export function DashboardNav() {
  const [active, setActive] = useState<string>("overview");
  const summary = useQuery(summaryQueryOptions());
  const lowStockCount = summary.data?.totals.low_stock_products ?? null;

  useEffect(() => {
    const elements = SECTIONS.map((section) => document.getElementById(section.id)).filter(
      (element): element is HTMLElement => element !== null,
    );

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 },
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  function jump(id: string) {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <nav
      aria-label="Dashboard sections"
      className="sticky top-14 z-20 -mx-4 border-b border-slate-200/60 bg-[#f4f7fa]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5">
        {SECTIONS.map((section) => {
          const isActive = active === section.id;
          const isLowStock = section.id === "low-stock";

          return (
            <button
              key={section.id}
              type="button"
              onClick={() => jump(section.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4cc9f0] lg:min-h-9 lg:px-3.5 lg:py-1.5",
                isActive
                  ? "bg-[#0d253f] text-white"
                  : "text-[#0d253f] hover:bg-[#4cc9f0]/20",
              )}
            >
              {section.label}
              {isLowStock && lowStockCount !== null && lowStockCount > 0 ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums",
                    isActive
                      ? "bg-[#ffd166] text-[#3d2c00]"
                      : "bg-[#ffd166]/50 text-[#3d2c00]",
                  )}
                >
                  {lowStockCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
