"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorBox, FieldError, dangerButton, inputClass, primaryButton } from "@/components/admin/common";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { categoriesQueryOptions } from "@/lib/query/catalog";
import { invalidateCatalog } from "@/lib/query/invalidate";
import { categorySchema, type CategoryValues } from "@/schemas/category";
import type { Category } from "@/types/category";

function nameError(error: unknown): string | null {
  return error instanceof ApiError ? (error.fieldErrors?.name?.[0] ?? null) : null;
}

function AddCategory() {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryValues>({ resolver: zodResolver(categorySchema), defaultValues: { name: "" } });

  const create = useMutation({
    mutationFn: (values: CategoryValues) => api("categories", { method: "POST", body: values }),
    onSuccess: async () => {
      await invalidateCatalog(queryClient);
      reset();
      toast.success("Category added.");
    },
    onError: (error) => {
      const message = nameError(error);

      if (message) setError("name", { type: "server", message });
      else toast.error(errorMessage(error));
    },
  });

  return (
    <form onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-1.5" noValidate>
      <div className="flex gap-2">
        <Input
          placeholder="New category name"
          aria-label="New category name"
          className={inputClass}
          aria-invalid={!!errors.name}
          {...register("name")}
        />
        <Button type="submit" disabled={create.isPending} className={primaryButton}>
          {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
          Add
        </Button>
      </div>
      <FieldError message={errors.name?.message} />
    </form>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: category.name },
  });

  const update = useMutation({
    mutationFn: (values: CategoryValues) => api(`categories/${category.id}`, { method: "PUT", body: values }),
    onSuccess: async () => {
      await invalidateCatalog(queryClient);
      setEditing(false);
      toast.success("Category renamed.");
    },
    onError: (error) => {
      const message = nameError(error);

      if (message) setError("name", { type: "server", message });
      else toast.error(errorMessage(error));
    },
  });

  const remove = useMutation({
    mutationFn: () => api(`categories/${category.id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidateCatalog(queryClient);
      toast.success(`${category.name} deleted.`);
    },
    onError: (error) => {
      setConfirmingDelete(false);
      toast.error(errorMessage(error, "Could not delete the category."));
    },
  });

  const count = category.products_count ?? 0;

  if (editing) {
    return (
      <li className="py-2.5">
        <form onSubmit={handleSubmit((values) => update.mutate(values))} className="space-y-1.5" noValidate>
          <div className="flex gap-2">
            <Input
              autoFocus
              aria-label={`Rename ${category.name}`}
              className={inputClass}
              aria-invalid={!!errors.name}
              {...register("name")}
            />
            <Button type="submit" disabled={update.isPending} aria-label="Save name" className={primaryButton}>
              {update.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-label="Cancel rename"
              onClick={() => setEditing(false)}
              className="h-11 border-2 border-slate-300"
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
          <FieldError message={errors.name?.message} />
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-slate-900">{category.name}</p>
        <p className="text-xs tabular-nums text-slate-600">
          {count} {count === 1 ? "product" : "products"}
        </p>
      </div>

      {confirmingDelete ? (
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-700 sm:inline">
            {count > 0 ? `${count} products become uncategorized.` : "Delete?"}
          </span>
          <Button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
            className={dangerButton}
          >
            {remove.isPending ? "Deleting..." : "Delete"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmingDelete(false)}
            className="h-10 border-2 border-slate-300"
          >
            Keep
          </Button>
        </div>
      ) : (
        <>
          <Button
            type="button"
            variant="outline"
            aria-label={`Rename ${category.name}`}
            onClick={() => setEditing(true)}
            className="h-10 border-2 border-slate-300"
          >
            <Pencil className="size-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-label={`Delete ${category.name}`}
            onClick={() => setConfirmingDelete(true)}
            className="h-10 border-2 border-slate-300 text-[#d90429] hover:bg-[#d90429]/10"
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </>
      )}
    </li>
  );
}

export function CategoriesManager({ onClose }: { onClose: () => void }) {
  const categories = useQuery(categoriesQueryOptions());

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Categories</DialogTitle>
          <DialogDescription>Group products so cashiers can filter the menu quickly.</DialogDescription>
        </DialogHeader>

        <AddCategory />

        {categories.isError ? (
          <ErrorBox error={categories.error} onRetry={() => void categories.refetch()} />
        ) : categories.isPending ? (
          <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading categories">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-10 w-10 rounded-lg" />
                <Skeleton className="h-10 w-10 rounded-lg" />
              </div>
            ))}
          </div>
        ) : categories.data.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-600">No categories yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {categories.data.map((category) => (
              <CategoryRow key={category.id} category={category} />
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
