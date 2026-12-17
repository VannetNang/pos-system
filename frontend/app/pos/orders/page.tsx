import type { Metadata } from "next";
import { OrdersTable } from "@/components/pos/orders-table";

export const metadata: Metadata = { title: "Order History" };

export default function OrdersPage() {
  return <OrdersTable />;
}
