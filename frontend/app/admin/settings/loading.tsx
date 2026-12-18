import { PageHeaderSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminSettingsLoading() {
  return (
    <div className="space-y-5 px-4 py-6 pr-6 md:px-6" aria-busy="true" aria-label="Loading settings">
      <div className="flex items-start justify-between gap-3">
        <PageHeaderSkeleton />
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-xl border-2 border-slate-200 bg-white">
              <div className="border-b-2 border-slate-200 px-4 py-3">
                <Skeleton className="h-5 w-36" />
              </div>
              <div className="grid gap-4 p-4 sm:grid-cols-2">
                {Array.from({ length: index === 3 ? 3 : 2 }).map((__, field) => (
                  <div key={field} className="space-y-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-xl border-2 border-slate-200 bg-white p-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-4 h-[420px] w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}
