"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { KeyRound, Loader2, TriangleAlert } from "lucide-react";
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
import { FieldError, inputClass } from "@/components/admin/common";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { resetPasswordSchema, type ResetPasswordValues } from "@/schemas/staff";
import type { User } from "@/types/user";

export function ResetPasswordDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", password_confirmation: "" },
  });

  const reset = useMutation({
    mutationFn: (values: ResetPasswordValues) =>
      api(`users/${user.id}/reset-password`, { method: "POST", body: values }),
    onSuccess: () => {
      toast.success(`Password changed. ${user.name} was signed out everywhere.`);
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fieldErrors) {
        const password = error.fieldErrors.password?.[0];
        const confirmation = error.fieldErrors.password_confirmation?.[0];

        if (password) setError("password", { type: "server", message: password });
        if (confirmation) setError("password_confirmation", { type: "server", message: confirmation });
        if (password || confirmation) return;
      }

      toast.error(errorMessage(error, "Could not reset the password."));
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !reset.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <KeyRound className="size-5" aria-hidden /> Reset password
          </DialogTitle>
          <DialogDescription>
            Set a new password for {user.name} ({user.email}).
          </DialogDescription>
        </DialogHeader>

        <div
          role="note"
          className="flex gap-2 rounded-xl border-2 border-[#ffd166] bg-[#ffd166]/20 p-3 text-sm text-[#3d2c00]"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          This signs them out on every device. They must use the new password to log back in.
        </div>

        <form onSubmit={handleSubmit((values) => reset.mutate(values))} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="reset-password" className="font-semibold">
              New password
            </Label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              className={inputClass}
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            <FieldError message={errors.password?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-password-confirm" className="font-semibold">
              Confirm new password
            </Label>
            <Input
              id="reset-password-confirm"
              type="password"
              autoComplete="new-password"
              className={inputClass}
              aria-invalid={!!errors.password_confirmation}
              {...register("password_confirmation")}
            />
            <FieldError message={errors.password_confirmation?.message} />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={reset.isPending}
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={reset.isPending}
              className="h-11 bg-[#0d253f] px-6 font-semibold text-white hover:bg-[#16385c]"
            >
              {reset.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {reset.isPending ? "Saving..." : "Reset password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
