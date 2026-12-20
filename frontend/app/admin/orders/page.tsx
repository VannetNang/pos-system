import type { Metadata } from "next";
import { OrdersTable } from "@/components/pos/orders-table";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ cashier?: string }>;
}) {
  const { cashier } = await searchParams;
  const parsed = Number(cashier);
  const initialCashierId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;

  return <OrdersTable admin initialCashierId={initialCashierId} />;
}
