import { PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function AdminOrdersLoading() {
  return (
    <div className="space-y-5 px-4 py-6 pr-6 md:px-6">
      <PageHeaderSkeleton />
      <TableSkeleton rows={8} columns={7} />
    </div>
  );
}
