"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, LayoutDashboard, Loader2, LogOut, Wallet } from "lucide-react";
import { activeShiftQueryOptions } from "@/lib/query/shifts";
import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-logout";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types/user";

const TABS = [
  { href: "/pos", label: "Order Menu", icon: ClipboardList, exact: true },
  { href: "/pos/summary", label: "My Shift", icon: Wallet, exact: false },
  { href: "/pos/orders", label: "Order History", icon: ClipboardList, exact: false },
] as const;

export function PosHeader({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const { logout, isPending } = useLogout();
  const activeShift = useQuery({ ...activeShiftQueryOptions(), retry: false });
  const shiftOpen = activeShift.data?.has_open_shift === true;
  const shiftTitle = shiftOpen ? "Shift active" : "No open shift";

  return (
    <header className="no-print sticky top-0 z-30 border-b-2 border-[#4cc9f0]/30 bg-[#0d253f] text-[#f8f9fa]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-x-6">
        <Link href="/pos" className="flex items-center gap-2 font-bold text-[#f8f9fa]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/favicon.svg" alt="VoKi Mini Mart 24/7 logo" className="size-9" />
          <span className="text-base sm:text-lg">VoKi Mini Mart 24/7</span>
        </Link>

        <nav aria-label="Cashier navigation" className="order-last flex w-full gap-1 lg:order-none lg:w-auto lg:justify-center">
          {TABS.map((tab) => {
            const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors",
                  active
                    ? "bg-[#4cc9f0] text-[#0d253f]"
                    : "text-[#f8f9fa]/80 hover:bg-white/10 hover:text-[#f8f9fa]",
                )}
              >
                <tab.icon className="size-4" aria-hidden />
                {tab.label}
                {tab.href === "/pos/summary" ? (
                  <span
                    title={shiftTitle}
                    className={cn(
                      "ml-0.5 size-2.5 shrink-0 rounded-full",
                      shiftOpen ? "bg-[#38b000]" : "bg-[#ffd166]",
                    )}
                  >
                    <span className="sr-only">{shiftTitle}</span>
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 lg:justify-end">
          {user.role === "admin" ? (
            <Button
              asChild
              variant="outline"
              className="h-11 border-[#4cc9f0]/50 bg-transparent font-semibold text-[#f8f9fa] hover:bg-[#4cc9f0]/15 hover:text-[#f8f9fa]"
            >
              <Link href="/admin">
                <LayoutDashboard className="size-4" aria-hidden />
                <span className="hidden md:inline">Admin Portal</span>
              </Link>
            </Button>
          ) : null}

          <div className="hidden text-right leading-tight sm:block">
            <p className="text-sm font-semibold text-[#f8f9fa]">{user.name}</p>
            <span
              className={cn(
                "inline-block rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
                user.role === "admin"
                  ? "bg-[#4cc9f0]/20 text-[#4cc9f0]"
                  : "bg-white/15 text-[#f8f9fa]",
              )}
            >
              {user.role === "admin" ? "Admin" : "Cashier"}
            </span>
          </div>

          <Button
            type="button"
            disabled={isPending}
            onClick={() => void logout()}
            className="h-11 border-2 border-[#d90429] bg-[#d90429] font-semibold text-white hover:border-[#b50323] hover:bg-[#b50323]"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <LogOut className="size-4" aria-hidden />
            )}
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
