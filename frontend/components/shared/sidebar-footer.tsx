"use client";

import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { LogOut, ChevronsUpDown, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useLogout } from "@/hooks/use-logout";
import type { SessionUser } from "@/types/user";

const UserFooter = ({ user }: { user: SessionUser }) => {
  const { logout, isPending } = useLogout();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="text-[#f8f9fa] hover:bg-[#16385c] hover:text-[#f8f9fa] data-[state=open]:bg-[#16385c] data-[state=open]:text-[#f8f9fa]"
            >
              <Avatar className="mr-1 h-8 w-8 rounded-lg">
                <AvatarFallback className="rounded-lg bg-[#4cc9f0] font-bold text-[#0d253f]">
                  {user.name.charAt(0).toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold text-[#f8f9fa]">{user.name}</span>
                <span className="truncate text-xs text-[#cbd5e1]">
                  {user.email}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto size-4 text-[#cbd5e1]" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            side="top"
            align="end"
            sideOffset={4}
          >
            <DropdownMenuItem asChild>
              <Link href="/pos">
                <ShoppingCart className="mr-2 size-4" />
                <span>Open POS terminal</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={isPending}
              onSelect={() => void logout()}
              className="text-[#d90429] focus:bg-[#d90429]/10 focus:text-[#d90429]"
            >
              <LogOut className="mr-2 size-4" />
              <span>{isPending ? "Signing out..." : "Log out"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};

export default UserFooter;
