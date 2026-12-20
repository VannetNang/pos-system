import type { Metadata } from "next";
import { ShiftsManager } from "@/components/admin/shifts/shifts-manager";

export const metadata: Metadata = { title: "Shifts & Cash Drawer" };

export default function AdminShiftsPage() {
  return <ShiftsManager />;
}
