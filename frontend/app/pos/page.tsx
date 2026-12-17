import type { Metadata } from "next";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { RegisterScreen } from "@/components/pos/register-screen";
import { getQueryClient, prefetchRegister } from "@/lib/query/server";

export const metadata: Metadata = { title: "Register" };

export default async function PosPage() {
  // Categories + first page of products load in parallel on the server,
  // so the terminal paints with products already on screen.
  await prefetchRegister().catch(() => undefined);

  return (
    <HydrationBoundary state={dehydrate(getQueryClient())}>
      <RegisterScreen />
    </HydrationBoundary>
  );
}
