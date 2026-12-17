import AdminSidebar from "@/components/pos/admin/admin-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { requireAdmin } from "@/lib/dal";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Redirects to /login (no session) or /pos (staff). Cookie decrypt only, no network.
  const { user } = await requireAdmin();

  return (
    <SidebarProvider>
      <AdminSidebar user={user} />
      <SidebarTrigger className="mt-7 ml-2" />

      <main className="w-full">{children}</main>
    </SidebarProvider>
  );
}
