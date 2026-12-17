import type { Metadata } from "next";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { PageShell } from "@/components/admin/common";
import { DashboardOverview } from "@/components/admin/dashboard/dashboard-overview";
import { getQueryClient, prefetchAdminDashboard } from "@/lib/query/server";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  // Every widget is fetched in parallel on the server; the client hydrates with data already there.
  await prefetchAdminDashboard().catch(() => undefined);

  return (
    <PageShell title="Dashboard" description="How the business is doing.">
      <HydrationBoundary state={dehydrate(getQueryClient())}>
        <DashboardOverview />
      </HydrationBoundary>
    </PageShell>
  );
}
