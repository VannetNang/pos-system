import { Skeleton } from "@/components/ui/skeleton";
import { PosProductGridSkeleton } from "@/components/shared/skeletons";

export default function PosLoading() {
  return (
    <div className="pos-register bg-pos-canvas text-pos-ink lg:flex lg:h-[calc(100dvh-66px)] lg:flex-col lg:overflow-hidden">
      <div className="flex min-h-0 flex-col gap-4 p-3 sm:p-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[7fr_minmax(320px,3fr)] lg:gap-5 lg:overflow-hidden lg:px-6 lg:py-5">
        <section className="flex min-w-0 flex-col gap-3 lg:min-h-0 lg:flex-1" aria-busy="true" aria-label="Loading menu">
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Skeleton className="h-11 min-w-60 flex-1 rounded-lg" />
            <Skeleton className="h-11 w-40 rounded-lg" />
            <Skeleton className="h-11 w-32 rounded-lg" />
          </div>
          <div className="pos-scroll min-h-0 pr-1 lg:flex-1 lg:overflow-y-auto">
            <PosProductGridSkeleton count={21} />
          </div>
        </section>

        <aside aria-busy="true" aria-label="Loading cart">
          <div className="rounded-xl border border-pos-line bg-pos-surface p-4">
            <Skeleton className="h-6 w-40" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3">
                  <Skeleton className="size-12 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-4 w-14 shrink-0" />
                </div>
              ))}
            </div>
            <Skeleton className="mt-6 h-24 w-full rounded-lg" />
            <Skeleton className="mt-4 h-12 w-full rounded-lg" />
          </div>
        </aside>
      </div>
    </div>
  );
}
