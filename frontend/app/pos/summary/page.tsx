import type { Metadata } from "next";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { DailySummary } from "@/components/pos/daily-summary";
import { todayInPhnomPenh } from "@/lib/format";
import { getQueryClient, prefetchDailySummary } from "@/lib/query/server";

export const metadata: Metadata = { title: "My Shift" };

export default async function SummaryPage() {
  const today = todayInPhnomPenh();

  await prefetchDailySummary(today).catch(() => undefined);

  return (
    <HydrationBoundary state={dehydrate(getQueryClient())}>
      <DailySummary initialDate={today} />
    </HydrationBoundary>
  );
}
