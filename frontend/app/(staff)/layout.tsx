import StaffDashboardSidebar from "@/components/pos/staff/staff-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import React from "react";

export const dynamic = "force-dynamic";

const layout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <SidebarProvider>
      <StaffDashboardSidebar />

      <main className="w-full">{children}</main>
    </SidebarProvider>
  );
};

export default layout;
