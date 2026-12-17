import { PageHeaderSkeleton, DashboardSkeleton } from "@/components/shared/skeletons";

export default function AdminDashboardLoading() {
  return (
    <div className="space-y-5 px-4 py-6 pr-6 md:px-6">
      <PageHeaderSkeleton />
      <DashboardSkeleton />
    </div>
  );
}
