import { PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function OrdersLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-6">
      <PageHeaderSkeleton />
      <TableSkeleton rows={8} />
    </div>
  );
}
