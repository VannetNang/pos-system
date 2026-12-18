import { CardsSkeleton, PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function AdminProductsLoading() {
  return (
    <div className="space-y-5 px-4 py-6 pr-6 md:px-6">
      <PageHeaderSkeleton />
      <CardsSkeleton />
      <TableSkeleton rows={8} columns={5} />
    </div>
  );
}
