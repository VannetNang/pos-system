import { PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function OrdersLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeaderSkeleton />
        <Skeleton className="h-11 w-40 rounded-lg" />
      </div>
      <TableSkeleton rows={8} withFilters={false} columns={5} />
    </div>
  );
}
