"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, Loader2, LogOut, ReceiptText, Store, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-logout";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types/user";

const TABS = [
  { href: "/pos", label: "Register", icon: Store, exact: true },
  { href: "/pos/summary", label: "My Shift", icon: Wallet, exact: false },
  { href: "/pos/orders", label: "Order History", icon: ClipboardList, exact: false },
] as const;

export function PosHeader({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const { logout, isPending } = useLogout();

  return (
    <header className="no-print sticky top-0 z-30 border-b-2 border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
        <Link href="/pos" className="flex items-center gap-2 font-bold text-slate-900">
          <span className="flex size-9 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ReceiptText className="size-5" aria-hidden />
          </span>
          <span className="hidden sm:inline">POS</span>
        </Link>

        <nav aria-label="Cashier navigation" className="flex gap-1">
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
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100",
                )}
              >
                <tab.icon className="size-4" aria-hidden />
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user.role === "admin" ? (
            <Button asChild variant="outline" className="h-11 border-2 border-slate-300 font-semibold">
              <Link href="/admin">
                <LayoutDashboard className="size-4" aria-hidden />
                <span className="hidden md:inline">Admin Portal</span>
              </Link>
            </Button>
          ) : null}

          <div className="hidden text-right leading-tight sm:block">
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <span
              className={cn(
                "inline-block rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
                user.role === "admin"
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-blue-100 text-blue-900",
              )}
            >
              {user.role === "admin" ? "Admin" : "Cashier"}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => void logout()}
            className="h-11 border-2 border-slate-300 font-semibold"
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
