"use client";

import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { Pagination } from "@/types/api";

export const selectClass =
  "h-11 rounded-lg border-2 border-slate-300 bg-white px-3 text-sm font-medium text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

export const inputClass =
  "h-11 border-2 border-slate-300 bg-white text-base focus-visible:border-[#0096c7] focus-visible:ring-2 focus-visible:ring-[#4cc9f0]/40";

/** Primary CTA button: brand navy with white text. */
export const primaryButton =
  "h-11 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]";

/** Accent CTA button: brand blue with white text. */
export const accentButton =
  "h-11 bg-[#0096c7] font-semibold text-white hover:bg-[#0077b6]";

/** Danger / delete button. */
export const dangerButton =
  "h-11 bg-[#d90429] font-semibold text-white hover:bg-[#b50323]";

export const badgeSuccess = "bg-[#38b000]/15 text-[#1e5c00]";
export const badgeWarning = "bg-[#ffd166] text-[#3d2c00]";
export const badgeDanger = "bg-[#d90429]/12 text-[#a3001f]";

export function PageShell({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[#0d253f]">{title}</h1>
          {description ? <p className="text-sm text-slate-600">{description}</p> : null}
        </div>
        {actions ? <div className="flex max-w-full flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-xl border-2 border-[#d90429]/40 bg-[#d90429]/5 p-4 text-[#7a0018]"
    >
      <AlertCircle className="size-5 shrink-0 text-[#d90429]" aria-hidden />
      <p className="flex-1 text-sm">{errorMessage(error)}</p>
      {onRetry ? (
        <Button onClick={onRetry} className="h-10 bg-[#0d253f] text-white hover:bg-[#16385c]">
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function Pager({
  pagination,
  fetching,
  onPage,
  noun,
}: {
  pagination: Pagination | undefined;
  fetching: boolean;
  onPage: (page: number) => void;
  noun: string;
}) {
  if (!pagination || pagination.last_page <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-slate-200 bg-white p-2"
    >
      <Button
        type="button"
        variant="outline"
        aria-label="Previous page"
        disabled={pagination.current_page <= 1}
        onClick={() => onPage(pagination.current_page - 1)}
        className="h-11 min-w-11 border-2 border-slate-300 px-3 font-semibold hover:border-[#0096c7] hover:bg-[#4cc9f0]/15 hover:text-[#0d253f] sm:px-4"
      >
        <ChevronLeft className="size-4" aria-hidden />
        <span className="hidden sm:inline">Previous</span>
      </Button>
      <span className="order-last flex w-full items-center justify-center gap-2 text-center text-sm font-semibold tabular-nums text-[#0d253f] sm:order-none sm:w-auto">
        {fetching ? <Loader2 className="size-4 animate-spin text-[#0096c7]" aria-hidden /> : null}
        Page <span className="rounded-md bg-[#0d253f] px-2 py-0.5 text-white">{pagination.current_page}</span> of{" "}
        {pagination.last_page} ({pagination.total} {noun})
      </span>
      <Button
        type="button"
        variant="outline"
        aria-label="Next page"
        disabled={pagination.current_page >= pagination.last_page}
        onClick={() => onPage(pagination.current_page + 1)}
        className="h-11 min-w-11 border-2 border-slate-300 px-3 font-semibold hover:border-[#0096c7] hover:bg-[#4cc9f0]/15 hover:text-[#0d253f] sm:px-4"
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </nav>
  );
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg border-2 border-slate-300 bg-white p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-11 min-w-11 shrink-0 whitespace-nowrap rounded-md px-3.5 text-sm font-semibold transition-colors sm:h-10 sm:px-3",
            value === option.value
              ? "bg-[#0d253f] text-white"
              : "text-[#0d253f]/80 hover:bg-[#4cc9f0]/15 hover:text-[#0d253f]",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm font-medium text-red-700">{message}</p> : null;
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-xl border-2 border-slate-200 bg-white", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-200 px-4 py-3">
        <h2 className="font-bold text-[#0d253f]">{title}</h2>
        {action ? <div className="max-w-full">{action}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
