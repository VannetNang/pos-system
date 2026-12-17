import { PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function OrdersLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4">
      <PageHeaderSkeleton />
      <TableSkeleton rows={8} />
    </div>
  );
}
