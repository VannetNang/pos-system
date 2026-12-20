"use client";

import { useState } from "react";
import { DashboardNav } from "@/components/admin/dashboard/dashboard-nav";
import { InsightsRow } from "@/components/admin/dashboard/insights-row";
import { KpiSection, type KpiPeriod } from "@/components/admin/dashboard/kpi-section";
import { LowStockTable } from "@/components/admin/dashboard/low-stock-table";
import { RecentOrders } from "@/components/admin/dashboard/recent-orders";
import { SalesTrendCard } from "@/components/admin/dashboard/sales-trend-card";
import { TopPerformers } from "@/components/admin/dashboard/top-performers";

export function DashboardOverview() {
  const [period, setPeriod] = useState<KpiPeriod>("day");

  return (
    <div className="space-y-5">
      <DashboardNav />

      <div id="overview" className="scroll-mt-20">
        <KpiSection period={period} onPeriodChange={setPeriod} />
      </div>

      <div id="sales-trend" className="scroll-mt-20">
        <SalesTrendCard />
      </div>

      <div id="insights" className="scroll-mt-20">
        <InsightsRow period={period} />
      </div>

      <div id="top-performers" className="scroll-mt-20">
        <TopPerformers />
      </div>

      <div id="recent-orders" className="scroll-mt-20">
        <RecentOrders />
      </div>

      <div id="low-stock" className="scroll-mt-20">
        <LowStockTable />
      </div>
    </div>
  );
}
