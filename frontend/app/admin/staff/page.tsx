import type { Metadata } from "next";
import { StaffManager } from "@/components/admin/staff/staff-manager";
import { requireAdmin } from "@/lib/dal";

export const metadata: Metadata = { title: "Staff" };

export default async function AdminStaffPage() {
  const { user } = await requireAdmin();

  return <StaffManager currentUserId={user.id} />;
}
