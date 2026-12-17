import type { Metadata } from "next";
import { OrdersTable } from "@/components/pos/orders-table";

export const metadata: Metadata = { title: "Orders" };

export default function AdminOrdersPage() {
  return <OrdersTable admin />;
}
