"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { ADMIN_KEY } from "@/lib/query/admin";
import type { User } from "@/types/user";

export function DeleteStaffDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [hasOrders, setHasOrders] = useState(false);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["users"] }),
      queryClient.invalidateQueries({ queryKey: [ADMIN_KEY] }),
    ]);
  }

  const remove = useMutation({
    mutationFn: () => api(`users/${user.id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await refresh();
      toast.success(`${user.name} was deleted.`);
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "USER_HAS_ORDERS") {
        setHasOrders(true);
        return;
      }

      toast.error(errorMessage(error, "Could not delete the account."));
    },
  });

  const deactivate = useMutation({
    mutationFn: () => api(`users/${user.id}`, { method: "PATCH", body: { is_active: false } }),
    onSuccess: async () => {
      await refresh();
      toast.success(`${user.name} was deactivated and signed out.`);
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not deactivate the account.")),
  });

  const busy = remove.isPending || deactivate.isPending;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            {hasOrders ? (
              <UserX className="size-5 text-[#8a6d00]" aria-hidden />
            ) : (
              <Trash2 className="size-5 text-[#d90429]" aria-hidden />
            )}
            {hasOrders ? "Cannot delete: has sales" : `Delete ${user.name}?`}
          </DialogTitle>
          <DialogDescription className="text-slate-700">
            {hasOrders
              ? `${user.name} has completed sales, which must stay in your records. Deactivate the account instead: they are signed out and can no longer log in, and their sales history is kept.`
              : "This permanently removes the account. Accounts with sales cannot be deleted; you will be offered to deactivate instead."}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            Cancel
          </Button>
          {hasOrders ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() => deactivate.mutate()}
              className="h-11 bg-[#0d253f] font-semibold text-white hover:bg-[#16385c]"
            >
              {deactivate.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Deactivate instead
            </Button>
          ) : (
            <Button
              type="button"
              disabled={busy}
              onClick={() => remove.mutate()}
              className="h-11 bg-[#d90429] font-semibold text-white hover:bg-[#b50323]"
            >
              {remove.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {remove.isPending ? "Deleting..." : "Delete account"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
