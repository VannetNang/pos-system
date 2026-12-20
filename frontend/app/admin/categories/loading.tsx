import { PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function AdminCategoriesLoading() {
  return (
    <div className="space-y-5 px-4 py-6 pr-6 md:px-6">
      <PageHeaderSkeleton />
      <TableSkeleton rows={6} columns={5} withFilters={false} />
    </div>
  );
}
