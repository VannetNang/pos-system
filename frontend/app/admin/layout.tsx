import type { CSSProperties } from "react";
import AdminSidebar from "@/components/pos/admin/admin-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { requireAdmin } from "@/lib/dal";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Redirects to /login (no session) or /pos (staff). Cookie decrypt only, no network.
  const { user } = await requireAdmin();

  return (
    <SidebarProvider
      className="bg-[#f4f7fa]"
      style={
        {
          "--sidebar": "#0d253f",
          "--sidebar-foreground": "#f8f9fa",
          "--sidebar-accent": "#16385c",
          "--sidebar-accent-foreground": "#f8f9fa",
          "--sidebar-border": "#1e4468",
          "--sidebar-ring": "#4cc9f0",
          "--ring": "#4cc9f0",
        } as CSSProperties
      }
    >
      <AdminSidebar user={user} />
      <SidebarTrigger className="mt-7 ml-2 text-[#0d253f] hover:bg-[#e2e8f0] hover:text-[#0d253f]" />

      <main className="min-h-svh w-full bg-[#f4f7fa] text-[#0d253f]">{children}</main>
    </SidebarProvider>
  );
}
