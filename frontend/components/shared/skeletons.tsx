import { Skeleton } from "@/components/ui/skeleton";

export function PageHeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
  );
}

export function FilterBarSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-nowrap gap-3 overflow-hidden" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className={index === 0 ? "h-11 w-52 shrink-0" : "h-11 w-40 shrink-0"} />
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 6,
  withFilters = true,
  columns = 5,
}: {
  rows?: number;
  withFilters?: boolean;
  columns?: number;
}) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {withFilters ? <FilterBarSkeleton /> : null}
      <div className="overflow-hidden rounded-xl border-2 border-slate-200 bg-white">
        <div className="flex items-center gap-4 border-b-2 border-slate-200 bg-slate-50 px-4 py-3.5">
          {Array.from({ length: columns }).map((_, index) => (
            <Skeleton key={index} className={index === 0 ? "h-3.5 w-28" : "h-3.5 flex-1"} />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 border-t border-slate-200 px-4 py-4">
            {Array.from({ length: columns }).map((__, cell) => (
              <Skeleton
                key={cell}
                className={
                  cell === 0
                    ? "h-4 w-28 shrink-0"
                    : cell === columns - 1
                      ? "ml-auto h-9 w-24 shrink-0"
                      : "h-4 min-w-0 flex-1"
                }
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl border-2 border-slate-200 bg-white p-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-8 w-32" />
        </div>
      ))}
    </div>
  );
}

/** Matches the POS ProductCatalog 7-column card layout. */
export function PosProductCardSkeleton() {
  return (
    <div className="flex h-[250px] flex-col overflow-hidden rounded-xl border border-pos-line bg-pos-surface">
      <Skeleton className="h-40 w-full shrink-0 rounded-none bg-slate-200/70" />
      <div className="flex min-h-0 flex-1 flex-col px-2.5 pt-2">
        <Skeleton className="h-4 w-4/5 bg-slate-200/70" />
        <Skeleton className="mt-1.5 h-4 w-3/5 bg-slate-200/70" />
        <div className="mt-auto flex items-center justify-between gap-2 pb-2.5 pt-1">
          <Skeleton className="h-5 w-14 bg-slate-200/70" />
          <Skeleton className="size-8 shrink-0 rounded-full bg-slate-200/70" />
        </div>
      </div>
    </div>
  );
}

export function PosProductGridSkeleton({ count = 21 }: { count?: number }) {
  return (
    <div
      className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(170px,1fr))]"
      aria-busy="true"
      aria-label="Loading products"
    >
      {Array.from({ length: count }).map((_, index) => (
        <PosProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
      <div className="flex gap-2 border-b border-slate-200/60 py-2" aria-hidden>
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-8 shrink-0 rounded-full" style={{ width: index === 0 ? 84 : 96 }} />
        ))}
      </div>

      <div className="space-y-4">
        <Skeleton className="h-11 w-full max-w-64 rounded-xl" />
        <section className="rounded-xl border-2 border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b-2 border-slate-200 px-4 py-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-11 w-64 rounded-lg" />
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-xl border-2 border-slate-200 p-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-32" />
              </div>
            ))}
          </div>
        </section>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-xl border-2 border-slate-200 bg-white p-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-8 w-20" />
            </div>
          ))}
        </div>
      </div>

      <section className="rounded-xl border-2 border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-4 py-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-10 w-72 rounded-lg" />
        </div>
        <div className="space-y-3 p-4">
          <div className="flex gap-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-72 w-full rounded-lg bg-slate-200/70" />
        </div>
      </section>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-3.5 w-56" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, card) => (
            <section key={card} className="rounded-xl border-2 border-slate-200 bg-white">
              <div className="space-y-1.5 border-b-2 border-slate-200 px-4 py-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="space-y-3 p-4">
                {card === 1 ? (
                  <Skeleton className="h-44 w-full rounded-lg" />
                ) : (
                  Array.from({ length: 4 }).map((__, row) => (
                    <div key={row} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-16" />
                      </div>
                      <Skeleton className="h-2.5 w-full rounded-full" />
                    </div>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-10 w-56 rounded-lg" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, card) => (
            <section key={card} className="rounded-xl border-2 border-slate-200 bg-white">
              <div className="border-b-2 border-slate-200 px-4 py-3">
                <Skeleton className="h-5 w-28" />
              </div>
              <div className="divide-y divide-slate-200 px-4 py-1">
                {Array.from({ length: 3 }).map((__, row) => (
                  <div key={row} className="flex items-center gap-3 py-2.5">
                    <Skeleton className="size-7 shrink-0 rounded-full bg-slate-200/70" />
                    <Skeleton className="size-10 shrink-0 rounded-lg bg-slate-200/70" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                    <Skeleton className="h-4 w-14 shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <section className="rounded-xl border-2 border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-4 py-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, row) => (
            <div key={row} className="flex items-center gap-4">
              <Skeleton className="h-4 w-16 shrink-0" />
              <Skeleton className="h-4 w-16 shrink-0" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-16 shrink-0" />
              <Skeleton className="h-9 w-28 shrink-0 rounded-lg" />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border-2 border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-4 py-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-36" />
        </div>
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, row) => (
            <div key={row} className="flex items-center gap-4">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
