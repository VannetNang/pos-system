"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Loader2, Pencil, Search, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBox, PageShell, Pager, inputClass, selectClass } from "@/components/admin/common";
import { DeleteStaffDialog } from "@/components/admin/staff/delete-staff-dialog";
import { ResetPasswordDialog } from "@/components/admin/staff/reset-password-dialog";
import { CreateStaffDialog, EditStaffDialog } from "@/components/admin/staff/staff-form-dialog";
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

export function StaffManager({ currentUserId }: { currentUserId: number }) {
  const [searchInput, setSearchInput] = useState("");
  const [role, setRole] = useState<StaffFilter["role"]>("staff");
  const [active, setActive] = useState<StaffFilter["active"]>("all");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialogs>(null);

  const search = useDebouncedValue(searchInput.trim(), 300);
  const users = useQuery(staffQueryOptions({ role, active, search, page }));
  const rows = users.data?.users ?? [];

  return (
    <PageShell
      title="Staff"
      description="Create cashier accounts and manage who can sign in."
      actions={
        <Button
          type="button"
          onClick={() => setDialog({ kind: "create" })}
          className="h-11 bg-slate-900 font-semibold text-white hover:bg-slate-800"
        >
          <UserPlus className="size-4" aria-hidden /> Add staff
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-500" aria-hidden />
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
            placeholder="Search name or email"
            aria-label="Search staff"
            className={cn(inputClass, "pl-10")}
          />
        </div>

        <select
          aria-label="Role"
          value={role}
          onChange={(event) => {
            setRole(event.target.value as StaffFilter["role"]);
            setPage(1);
          }}
          className={selectClass}
        >
          <option value="staff">Staff only</option>
          <option value="admin">Admins only</option>
          <option value="all">All roles</option>
        </select>

        <select
          aria-label="Status"
          value={active}
          onChange={(event) => {
            setActive(event.target.value as StaffFilter["active"]);
            setPage(1);
          }}
          className={selectClass}
        >
          <option value="all">Active and deactivated</option>
          <option value="active">Active only</option>
          <option value="inactive">Deactivated only</option>
        </select>
      </div>

      {users.isError ? <ErrorBox error={users.error} onRetry={() => void users.refetch()} /> : null}

      <div
        className={cn(
          "overflow-x-auto rounded-xl border-2 border-slate-200 bg-white",
          users.isPlaceholderData && "opacity-60 transition-opacity",
        )}
      >
        <table className="w-full min-w-195 text-left text-sm">
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Revenue</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {users.isPending ? (
              <tr>
                <td colSpan={6} className="p-10 text-center">
                  <Loader2 className="mx-auto size-6 animate-spin text-slate-500" aria-label="Loading staff" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-slate-600">
                  No accounts match these filters.
                </td>
              </tr>
            ) : (
              rows.map((user) => (
                <tr key={user.id} className="text-slate-900">
                  <td className="px-4 py-3">
                    <p className="font-semibold">
                      {user.name}
                      {user.id === currentUserId ? <span className="ml-2 text-xs font-normal text-slate-600">(you)</span> : null}
                    </p>
                    <p className="text-xs text-slate-600">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-bold",
                        user.role === "admin" ? "bg-emerald-100 text-emerald-900" : "bg-blue-100 text-blue-900",
                      )}
                    >
                      {user.role === "admin" ? "Admin" : "Cashier"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-bold",
                        user.is_active ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-800",
                      )}
                    >
                      {user.is_active ? "Active" : "Deactivated"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{user.completed_orders_count ?? 0}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatUsd(user.completed_revenue ?? 0)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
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
                          className="h-10 border-2 border-slate-300 text-red-700"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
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
