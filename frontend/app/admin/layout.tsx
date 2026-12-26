import type { CSSProperties } from "react";
import Link from "next/link";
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
      className="flex h-dvh min-h-0 overflow-hidden bg-[#f4f7fa]"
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

      <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-1 border-b border-slate-200 bg-[#f4f7fa]/95 px-2 backdrop-blur sm:px-3">
          <SidebarTrigger className="size-11 shrink-0 text-[#0d253f] hover:bg-[#e2e8f0] hover:text-[#0d253f]" />
          <Link
            href="/admin"
            className="truncate text-sm font-bold tracking-tight text-[#0d253f] sm:text-base"
          >
            VoKi Mini Mart 24/7
          </Link>
          <span className="ml-auto pr-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500 sm:text-xs">
            Admin
          </span>
        </header>

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain bg-[#f4f7fa] text-[#0d253f]">
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
