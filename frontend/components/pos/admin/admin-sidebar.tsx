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
} from "@/components/ui/sidebar";
import { Package, LayoutDashboard, Users, ClipboardList } from "lucide-react";
import Link from "next/link";
import type { SessionUser } from "@/types/user";

const AdminSidebar = ({ user }: { user: SessionUser }) => {
  const items = [
    {
      title: "Dashboard",
      icon: LayoutDashboard,
      url: "/admin",
      color: "text-blue-500",
    },
    {
      title: "Orders",
      icon: ClipboardList,
      url: "/admin/orders",
      color: "text-violet-600",
    },
    {
      title: "Staff",
      icon: Users,
      url: "/admin/staff",
      color: "text-orange-500",
    },
    {
      title: "Products",
      icon: Package,
      url: "/admin/products",
      color: "text-emerald-500",
    },
  ];

  return (
    <Sidebar className="border-r border-border/50 shadow-sm">
      {/* Header with better Branding */}
      <SidebarHeader className="py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              className="hover:bg-transparent"
            >
              <Link href="/admin" className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/favicon.svg" alt="VoKi Mini Mart 24/7 logo" className="size-10" />
                <div className="flex flex-col">
                  <span className="font-bold tracking-tight text-foreground">
                                        VoKi Mini Mart 24/7
                  </span>
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                    Administrator
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator className="mx-2 opacity-50" />

      {/* Main Content */}
      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 pb-2 text-[11px] uppercase tracking-wider font-semibold text-muted-foreground/70">
            Main Menu
          </SidebarGroupLabel>
          <SidebarMenu className="gap-1">
            {items.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  tooltip={item.title}
                  className="h-[68px] rounded-xl transition-all duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98]"
                >
                  <Link
                    href={item.url}
                    className="flex items-center gap-4 px-3"
                  >
                    <item.icon className={`size-6 shrink-0 ${item.color}`} />
                    <span className="font-medium text-[15px]">
                      {item.title}
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="p-4 border-t border-border/40">
        <UserFooter user={user} />
      </SidebarFooter>
    </Sidebar>
  );
};

export default AdminSidebar;
