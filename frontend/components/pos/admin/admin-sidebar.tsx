"use client";

import UserFooter from "@/components/shared/sidebar-footer";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Package, LayoutDashboard, Users, ClipboardList, Clock, Tags, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types/user";

const AdminSidebar = ({ user }: { user: SessionUser }) => {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  // Close the mobile drawer after a navigation link is tapped.
  function closeOnMobile() {
    if (isMobile) setOpenMobile(false);
  }

  const items = [
    {
      title: "Dashboard",
      icon: LayoutDashboard,
      url: "/admin",
      color: "text-[#4cc9f0]",
      exact: true,
    },
    {
      title: "Orders",
      icon: ClipboardList,
      url: "/admin/orders",
      color: "text-[#4cc9f0]",
      exact: false,
    },
    {
      title: "Shifts",
      icon: Clock,
      url: "/admin/shifts",
      color: "text-[#4cc9f0]",
      exact: false,
    },
    {
      title: "Staff",
      icon: Users,
      url: "/admin/staff",
      color: "text-[#4cc9f0]",
      exact: false,
    },
    {
      title: "Products",
      icon: Package,
      url: "/admin/products",
      color: "text-[#4cc9f0]",
      exact: false,
    },
    {
      title: "Categories",
      icon: Tags,
      url: "/admin/categories",
      color: "text-[#4cc9f0]",
      exact: false,
    },
    {
      title: "Settings",
      icon: Settings,
      url: "/admin/settings",
      color: "text-[#4cc9f0]",
      exact: false,
    },
  ];

  return (
    <Sidebar className="flex h-dvh min-h-dvh flex-col justify-between gap-0 border-r border-[#1e4468] bg-[#0d253f] shadow-sm lg:h-full lg:min-h-0">
      {/* Header with branding */}
      <SidebarHeader className="shrink-0 py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-transparent">
              <Link href="/admin" className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/favicon.svg" alt="VoKi Mini Mart 24/7 logo" className="size-10" />
                <div className="flex flex-col">
                  <span className="font-bold tracking-tight text-[#f8f9fa]">VoKi Mini Mart 24/7</span>
                  <span className="text-[10px] font-medium uppercase tracking-widest text-[#cbd5e1]">
                    Administrator
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator className="mx-2 border-[#1e4468] opacity-70" />

      {/* Main menu */}
      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]/80">
            Main Menu
          </SidebarGroupLabel>
          <SidebarMenu className="gap-1">
            {items.map((item) => {
              const active = item.exact ? pathname === item.url : pathname.startsWith(item.url);

              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    tooltip={item.title}
                    className={cn(
                      "h-[68px] rounded-xl transition-all duration-200 active:scale-[0.98]",
                      active
                        ? "bg-[#4cc9f0] text-[#0d253f] hover:bg-[#4cc9f0] hover:text-[#0d253f]"
                        : "text-[#f8f9fa] hover:bg-[#16385c] hover:text-[#f8f9fa]",
                    )}
                  >
                    <Link href={item.url} onClick={closeOnMobile} className="flex items-center gap-4 px-3">
                      <item.icon
                        className={cn("size-6 shrink-0", active ? "text-[#0d253f]" : item.color)}
                      />
                      <span className="font-medium text-[15px]">{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="shrink-0 border-t border-[#1e4468] bg-[#0d253f] p-4">
        <UserFooter user={user} />
      </SidebarFooter>
    </Sidebar>
  );
};

export default AdminSidebar;
