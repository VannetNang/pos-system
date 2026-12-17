"use client";

import { KpiSection } from "@/components/admin/dashboard/kpi-section";
import { LowStockTable } from "@/components/admin/dashboard/low-stock-table";
import { SalesTrendCard } from "@/components/admin/dashboard/sales-trend-card";
import { TopPerformers } from "@/components/admin/dashboard/top-performers";

export function DashboardOverview() {
  return (
    <div className="space-y-5">
      <KpiSection />
      <SalesTrendCard />
      <TopPerformers />
      <LowStockTable />
    </div>
  );
}
