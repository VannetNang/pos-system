"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUpDown,
  ChevronDown,
  KeyRound,
  Pencil,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBox, PageShell, Pager, primaryButton } from "@/components/admin/common";
import { DeleteStaffDialog } from "@/components/admin/staff/delete-staff-dialog";
import { ResetPasswordDialog } from "@/components/admin/staff/reset-password-dialog";
import { CreateStaffDialog, EditStaffDialog } from "@/components/admin/staff/staff-form-dialog";
import { StaffPerformance } from "@/components/admin/staff/staff-performance";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatUsd } from "@/lib/format";
import { staffQueryOptions, type StaffFilter } from "@/lib/query/admin";
import { cn } from "@/lib/utils";
import type { User } from "@/types/user";

type Dialogs =
  | { kind: "create" }
  | { kind: "edit"; user: User }
  | { kind: "reset"; user: User }
  | { kind: "delete"; user: User }
  | null;

type SortKey = NonNullable<StaffFilter["sort"]>;

const BRAND_SELECT_CLASS =
  "h-11 w-full cursor-pointer appearance-none rounded-lg border border-[#0d253f]/15 bg-white pl-3 pr-9 text-sm font-semibold text-[#0d253f] outline-none transition-colors hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40";

function BrandSelect({
  className,
  children,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <select {...props} className={BRAND_SELECT_CLASS}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]"
        aria-hidden
      />
    </div>
  );
}

function StaffRowsSkeleton() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, index) => (
        <tr key={index} className="border-t border-slate-200">
          <td className="px-4 py-3">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-16 rounded-full" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-20 rounded-full" />
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-4 w-8" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-4 w-16" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-4 w-16" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end gap-2">
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-20 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

function SortHeader({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "-my-2 inline-flex items-center gap-1.5 py-2 text-xs font-semibold uppercase tracking-wide transition-colors",
        active ? "text-[#0d253f]" : "text-slate-600 hover:text-[#0096c7]",
      )}
    >
      {label}
      {active ? (
        <ArrowDown className="size-3.5 text-[#0096c7]" aria-hidden />
      ) : (
        <ArrowUpDown className="size-3.5 text-slate-400" aria-hidden />
      )}
    </button>
  );
}

export function StaffManager({ currentUserId }: { currentUserId: number }) {
  const [searchInput, setSearchInput] = useState("");
  const [role, setRole] = useState<StaffFilter["role"]>("staff");
  const [active, setActive] = useState<StaffFilter["active"]>("all");
  const [sort, setSort] = useState<SortKey>("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialogs>(null);

  const search = useDebouncedValue(searchInput.trim(), 300);
  const users = useQuery(staffQueryOptions({ role, active, search, sort, page }));
  const rows = users.data?.users ?? [];
  const showSkeleton = users.isPending || users.isPlaceholderData;

  function toggleSort(key: Exclude<SortKey, "">) {
    setSort((current) => (current === key ? "" : key));
    setPage(1);
  }

  return (
    <PageShell
      title="Staff"
      description="Create cashier accounts, track performance and manage who can sign in."
      actions={
        <Button
          type="button"
          onClick={() => setDialog({ kind: "create" })}
          className={primaryButton}
        >
          <UserPlus className="size-4" aria-hidden /> Add staff
        </Button>
      }
    >
      <StaffPerformance />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
        <div className="relative w-full sm:col-span-2 lg:min-w-64 lg:flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#0096c7]"
            aria-hidden
          />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
            placeholder="Search name or email"
            aria-label="Search staff"
            className="h-11 w-full rounded-lg border border-[#0d253f]/15 bg-white pl-9 pr-3 text-sm font-semibold text-[#0d253f] outline-none transition-colors placeholder:font-medium placeholder:text-slate-400 hover:border-[#0096c7] focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
          />
        </div>

        <BrandSelect
          aria-label="Role"
          value={role}
          onChange={(event) => {
            setRole(event.target.value as StaffFilter["role"]);
            setPage(1);
          }}
          className="w-full sm:w-44"
        >
          <option value="staff">Staff only</option>
          <option value="admin">Admins only</option>
          <option value="all">All roles</option>
        </BrandSelect>

        <BrandSelect
          aria-label="Status"
          value={active}
          onChange={(event) => {
            setActive(event.target.value as StaffFilter["active"]);
            setPage(1);
          }}
          className="w-full sm:w-56"
        >
          <option value="all">Active and deactivated</option>
          <option value="active">Active only</option>
          <option value="inactive">Deactivated only</option>
        </BrandSelect>
      </div>

      {users.isError ? <ErrorBox error={users.error} onRetry={() => void users.refetch()} /> : null}

      <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-xl border-2 border-slate-200 bg-white">
        <table className="w-full min-w-[70rem] text-left text-sm" aria-busy={showSkeleton}>
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="Orders" active={sort === "orders"} onClick={() => toggleSort("orders")} />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="Revenue" active={sort === "revenue"} onClick={() => toggleSort("revenue")} />
              </th>
              <th className="px-4 py-3 text-right">Avg order</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {showSkeleton ? (
              <StaffRowsSkeleton />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-600">
                  No accounts match these filters.
                </td>
              </tr>
            ) : (
              rows.map((user) => {
                const orders = user.completed_orders_count ?? 0;
                const revenue = user.completed_revenue ?? 0;

                return (
                  <tr key={user.id} className="text-[#0d253f] transition-colors hover:bg-[#f4f7fa]">
                    <td className="px-4 py-3">
                      <p className="font-semibold">
                        {user.name}
                        {user.id === currentUserId ? (
                          <span className="ml-2 text-xs font-normal text-slate-600">(you)</span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-600">{user.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold",
                          user.role === "admin"
                            ? "bg-[#0096c7]/15 text-[#0077b6]"
                            : "bg-[#0d253f]/10 text-[#0d253f]",
                        )}
                      >
                        {user.role === "admin" ? "Admin" : "Cashier"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold",
                          user.is_active
                            ? "bg-[#38b000]/15 text-[#1e5c00]"
                            : "bg-[#d90429]/15 text-[#a3001f]",
                        )}
                      >
                        {user.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{orders}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatUsd(revenue)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatUsd(orders > 0 ? revenue / orders : 0)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/orders?cashier=${user.id}`}
                          className="inline-flex h-10 items-center rounded-lg px-2.5 text-sm font-semibold text-[#0096c7] transition-colors hover:bg-[#4cc9f0]/15 hover:text-[#0077b6]"
                        >
                          View orders
                        </Link>
                        <Button
                          type="button"
                          variant="outline"
                          aria-label={`Edit ${user.name}`}
                          onClick={() => setDialog({ kind: "edit", user })}
                          className="h-10 border-2 border-slate-300 font-semibold"
                        >
                          <Pencil className="size-4" aria-hidden /> Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          aria-label={`Reset password for ${user.name}`}
                          onClick={() => setDialog({ kind: "reset", user })}
                          className="h-10 border-2 border-slate-300"
                        >
                          <KeyRound className="size-4" aria-hidden />
                        </Button>
                        {user.id !== currentUserId ? (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Delete ${user.name}`}
                            onClick={() => setDialog({ kind: "delete", user })}
                            className="h-10 border-2 border-slate-300 text-[#d90429] hover:bg-[#d90429]/10"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pager pagination={users.data?.pagination} fetching={users.isFetching} onPage={setPage} noun="accounts" />

      {dialog?.kind === "create" ? <CreateStaffDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "edit" ? (
        <EditStaffDialog user={dialog.user} isSelf={dialog.user.id === currentUserId} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === "reset" ? <ResetPasswordDialog user={dialog.user} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "delete" ? <DeleteStaffDialog user={dialog.user} onClose={() => setDialog(null)} /> : null}
    </PageShell>
  );
}
