import { CardsSkeleton, PageHeaderSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function SummaryLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-6">
      <PageHeaderSkeleton />
      <CardsSkeleton />
      <TableSkeleton rows={5} withFilters={false} columns={4} />
    </div>
  );
}
