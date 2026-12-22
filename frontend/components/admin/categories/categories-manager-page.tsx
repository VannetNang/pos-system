"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorBox, PageShell, dangerButton, inputClass } from "@/components/admin/common";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatUsd } from "@/lib/format";
import { adminCategoriesQueryOptions } from "@/lib/query/categories";
import { ADMIN_KEY } from "@/lib/query/admin";
import { cn } from "@/lib/utils";
import type { AdminCategory } from "@/types/category";

const labelClass = "text-sm font-semibold text-[#0d253f]";

function invalidateAfterCategoryChange(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-categories"] }),
    queryClient.invalidateQueries({ queryKey: ["categories"] }),
    queryClient.invalidateQueries({ queryKey: [ADMIN_KEY] }),
    queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
    queryClient.invalidateQueries({ queryKey: ["products"] }),
  ]);
}

interface CategoryFormValues {
  name: string;
  slug: string;
  description: string;
}

function CategoryFormDialog({
  category,
  onClose,
}: {
  category: AdminCategory | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<CategoryFormValues>({
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
  });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: values.name.trim(),
        slug: values.slug.trim() || null,
        description: values.description.trim() || null,
      };

      return category
        ? api(`admin/categories/${category.id}`, { method: "PUT", body })
        : api("admin/categories", { method: "POST", body });
    },
    onSuccess: async () => {
      await invalidateAfterCategoryChange(queryClient);
      toast.success(category ? "Category updated." : "Category created.");
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not save category.")),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#0d253f]">
            {category ? "Edit Category" : "Add Category"}
          </DialogTitle>
          <DialogDescription>
            {category
              ? "Update the category name, slug or description."
              : "Create a category to group products in the catalog."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className={labelClass}>Name</span>
            <Input
              autoFocus
              value={values.name}
              onChange={(event) => setValues({ ...values, name: event.target.value })}
              className={inputClass}
              placeholder="e.g. Beverages"
              required
              maxLength={100}
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Slug (optional)</span>
            <Input
              value={values.slug}
              onChange={(event) => setValues({ ...values, slug: event.target.value })}
              className={inputClass}
              placeholder="Generated from the name when empty"
              maxLength={100}
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Description (optional)</span>
            <textarea
              value={values.description}
              onChange={(event) => setValues({ ...values, description: event.target.value })}
              rows={3}
              maxLength={1000}
              className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0d253f] outline-none transition-colors focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
              placeholder="Short note about this category"
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={save.isPending || values.name.trim() === ""}
              className="h-11 bg-[#0096c7] font-semibold text-white hover:bg-[#0077b6]"
            >
              {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {save.isPending ? "Saving..." : category ? "Save changes" : "Create category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteCategoryDialog({
  category,
  onClose,
}: {
  category: AdminCategory;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: () => api(`admin/categories/${category.id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidateAfterCategoryChange(queryClient);
      toast.success(`${category.name} deleted.`);
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not delete the category.")),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#d90429]">Delete {category.name}?</DialogTitle>
          <DialogDescription>
            This permanently removes the category. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
            className={dangerButton}
          >
            {remove.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
            {remove.isPending ? "Deleting..." : "Delete category"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RowsSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <tr key={index} className="border-t border-slate-200">
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-1.5 h-3 w-48" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-20 rounded-full" />
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-4 w-14" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end">
              <Skeleton className="h-4 w-20" />
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex justify-end gap-2">
              <Skeleton className="h-10 w-20 rounded-lg" />
              <Skeleton className="h-10 w-24 rounded-lg" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

export function CategoriesManagerPage() {
  const categories = useQuery(adminCategoriesQueryOptions());
  const [dialog, setDialog] = useState<
    { kind: "create" } | { kind: "edit"; category: AdminCategory } | { kind: "delete"; category: AdminCategory } | null
  >(null);
  const rows = categories.data ?? [];
  const showSkeleton = categories.isPending;

  return (
    <PageShell
      title="Categories"
      description="Organize products and track stock value per category."
      actions={
        <Button
          type="button"
          onClick={() => setDialog({ kind: "create" })}
          className="h-11 bg-[#0096c7] font-semibold text-white hover:bg-[#0077b6]"
        >
          <Plus className="size-4" aria-hidden /> Add Category
        </Button>
      }
    >
      {categories.isError ? (
        <ErrorBox error={categories.error} onRetry={() => void categories.refetch()} />
      ) : null}

      <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-xl border-2 border-slate-200 bg-white">
        <table className="w-full min-w-[52rem] text-left text-sm" aria-busy={showSkeleton}>
          <thead className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Category Name</th>
              <th className="px-4 py-3">Products Count</th>
              <th className="px-4 py-3 text-right">Total Units in Stock</th>
              <th className="px-4 py-3 text-right">Inventory Value ($)</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {showSkeleton ? (
              <RowsSkeleton />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-10 text-center text-slate-600">
                  No categories yet. Use{" "}
                  <span className="font-semibold text-[#0d253f]">+ Add Category</span> to create one.
                </td>
              </tr>
            ) : (
              rows.map((category) => {
                const count = category.products_count;
                const hasProducts = count > 0;

                return (
                  <tr key={category.id} className="text-[#0d253f] transition-colors hover:bg-[#f4f7fa]">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{category.name}</p>
                      <p className="text-xs text-slate-500">
                        {category.slug}
                        {category.description ? ` · ${category.description}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/products?category=${category.id}`}
                        className="inline-flex rounded-full bg-[#4cc9f0]/25 px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#0d253f] transition-colors hover:bg-[#0096c7] hover:text-white"
                        title="View products in this category"
                      >
                        {count} {count === 1 ? "product" : "products"}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {category.total_units.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatUsd(category.total_stock_value)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          aria-label={`Edit ${category.name}`}
                          onClick={() => setDialog({ kind: "edit", category })}
                          className="h-10 border-2 border-slate-300 font-semibold"
                        >
                          <Pencil className="size-4" aria-hidden /> Edit
                        </Button>
                        <span title={hasProducts ? `Cannot delete: ${count} products still use this category` : undefined}>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={hasProducts}
                            aria-label={`Delete ${category.name}`}
                            onClick={() => setDialog({ kind: "delete", category })}
                            className={cn(
                              "h-10 border-2 border-slate-300 font-semibold",
                              hasProducts
                                ? "cursor-not-allowed text-slate-400 opacity-60"
                                : "text-[#d90429] hover:bg-[#d90429]/10",
                            )}
                          >
                            <Trash2 className="size-4" aria-hidden /> Delete
                          </Button>
                        </span>
                      </div>
                      {hasProducts ? (
                        <p className="mt-1 text-right text-[11px] font-medium text-slate-500">
                          Has {count} {count === 1 ? "product" : "products"} — move them first
                        </p>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {dialog?.kind === "create" ? <CategoryFormDialog category={null} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "edit" ? <CategoryFormDialog category={dialog.category} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "delete" ? <DeleteCategoryDialog category={dialog.category} onClose={() => setDialog(null)} /> : null}
    </PageShell>
  );
}
