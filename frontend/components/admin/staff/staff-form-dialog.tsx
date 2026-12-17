"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldError, inputClass, selectClass } from "@/components/admin/common";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { ADMIN_KEY } from "@/lib/query/admin";
import { cn } from "@/lib/utils";
import {
  createStaffSchema,
  editStaffSchema,
  type CreateStaffValues,
  type EditStaffValues,
} from "@/schemas/staff";
import type { User } from "@/types/user";

function useStaffInvalidation() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["users"] }),
      queryClient.invalidateQueries({ queryKey: [ADMIN_KEY] }),
    ]);
}

/** Copies Laravel's 422 field errors onto the form. Returns true if any field matched. */
function applyFieldErrors<T extends string>(
  error: unknown,
  fields: readonly T[],
  setError: (name: T, error: { type: string; message: string }) => void,
): boolean {
  if (!(error instanceof ApiError) || !error.fieldErrors) return false;

  let matched = false;

  for (const field of fields) {
    const message = error.fieldErrors[field]?.[0];

    if (message) {
      setError(field, { type: "server", message });
      matched = true;
    }
  }

  return matched;
}

export function CreateStaffDialog({ onClose }: { onClose: () => void }) {
  const invalidate = useStaffInvalidation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { name: "", email: "", role: "staff", password: "", password_confirmation: "" },
  });

  const create = useMutation({
    mutationFn: (values: CreateStaffValues) => api("users", { method: "POST", body: values }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Account created. Share the temporary password with them in person.");
      onClose();
    },
    onError: (error) => {
      const matched = applyFieldErrors(
        error,
        ["name", "email", "role", "password", "password_confirmation"] as const,
        setError,
      );

      if (!matched) toast.error(errorMessage(error, "Could not create the account."));
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !create.isPending && onClose()}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Add staff account</DialogTitle>
          <DialogDescription>
            They sign in with this email and the temporary password you set. There is no public sign-up.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="staff-name" className="font-semibold">
              Full name
            </Label>
            <Input id="staff-name" className={inputClass} aria-invalid={!!errors.name} {...register("name")} />
            <FieldError message={errors.name?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-email" className="font-semibold">
              Email
            </Label>
            <Input
              id="staff-email"
              type="email"
              autoComplete="off"
              className={inputClass}
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            <FieldError message={errors.email?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-role" className="font-semibold">
              Role
            </Label>
            <select id="staff-role" className={cn(selectClass, "w-full")} {...register("role")}>
              <option value="staff">Staff (cashier)</option>
              <option value="admin">Admin</option>
            </select>
            <FieldError message={errors.role?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="staff-password" className="font-semibold">
                Temporary password
              </Label>
              <Input
                id="staff-password"
                type="password"
                autoComplete="new-password"
                className={inputClass}
                aria-invalid={!!errors.password}
                {...register("password")}
              />
              <FieldError message={errors.password?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-password-confirm" className="font-semibold">
                Confirm password
              </Label>
              <Input
                id="staff-password-confirm"
                type="password"
                autoComplete="new-password"
                className={inputClass}
                aria-invalid={!!errors.password_confirmation}
                {...register("password_confirmation")}
              />
              <FieldError message={errors.password_confirmation?.message} />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={create.isPending}
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={create.isPending}
              className="h-11 bg-slate-900 px-6 font-semibold text-white hover:bg-slate-800"
            >
              {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {create.isPending ? "Creating..." : "Create account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditStaffDialog({
  user,
  isSelf,
  onClose,
}: {
  user: User;
  /** The admin editing their own account: role and active state are locked. */
  isSelf: boolean;
  onClose: () => void;
}) {
  const invalidate = useStaffInvalidation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EditStaffValues>({
    resolver: zodResolver(editStaffSchema),
    defaultValues: { name: user.name, email: user.email, role: user.role, is_active: user.is_active },
  });

  const update = useMutation({
    mutationFn: (values: EditStaffValues) =>
      // Locked fields are not sent for your own account, so the API never sees a self-demotion.
      api(`users/${user.id}`, {
        method: "PATCH",
        body: isSelf ? { name: values.name, email: values.email } : values,
      }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Account updated.");
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "SELF_PROTECTION") {
        toast.error("You cannot deactivate or demote your own account.");
        return;
      }

      const matched = applyFieldErrors(error, ["name", "email", "role", "is_active"] as const, setError);

      if (!matched) toast.error(errorMessage(error, "Could not update the account."));
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !update.isPending && onClose()}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Edit {user.name}</DialogTitle>
          <DialogDescription>
            {isSelf
              ? "This is your own account: role and active status are locked."
              : "Deactivating signs them out everywhere and blocks new logins."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => update.mutate(values))} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="edit-name" className="font-semibold">
              Full name
            </Label>
            <Input id="edit-name" className={inputClass} aria-invalid={!!errors.name} {...register("name")} />
            <FieldError message={errors.name?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-email" className="font-semibold">
              Email
            </Label>
            <Input
              id="edit-email"
              type="email"
              className={inputClass}
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            <FieldError message={errors.email?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-role" className="font-semibold">
              Role
            </Label>
            <select
              id="edit-role"
              disabled={isSelf}
              className={cn(selectClass, "w-full disabled:opacity-60")}
              {...register("role")}
            >
              <option value="staff">Staff (cashier)</option>
              <option value="admin">Admin</option>
            </select>
            <FieldError message={errors.role?.message} />
          </div>

          <label
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl border-2 border-slate-300 p-3",
              isSelf && "opacity-60",
            )}
          >
            <span>
              <span className="block font-semibold text-slate-900">Account active</span>
              <span className="block text-xs text-slate-600">Turn off to block this person from signing in.</span>
            </span>
            <input
              type="checkbox"
              disabled={isSelf}
              className="size-6 accent-slate-900"
              {...register("is_active")}
            />
          </label>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={update.isPending}
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={update.isPending}
              className="h-11 bg-slate-900 px-6 font-semibold text-white hover:bg-slate-800"
            >
              {update.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {update.isPending ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
