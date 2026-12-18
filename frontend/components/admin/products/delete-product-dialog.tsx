"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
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
import { errorMessage } from "@/lib/api/errors";
import { invalidateCatalog } from "@/lib/query/invalidate";
import type { Product } from "@/types/product";

export function DeleteProductDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: () => api(`products/${product.id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidateCatalog(queryClient);
      toast.success(`${product.name} was removed from the catalog.`);
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not delete the product.")),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Trash2 className="size-5 text-[#d90429]" aria-hidden /> Delete {product.name}?
          </DialogTitle>
          <DialogDescription className="space-y-2 text-slate-700">
            <span className="block">
              The product disappears from the POS and the product list. This cannot be undone from here.
            </span>
            <span className="block font-semibold text-slate-900">
              Past orders and receipts that include it stay intact.
            </span>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={remove.isPending}
            onClick={onClose}
            className="h-11 border-2 border-slate-300 font-semibold"
          >
            Keep product
          </Button>
          <Button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
            className="h-11 bg-[#d90429] font-semibold text-white hover:bg-[#b50323]"
          >
            {remove.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {remove.isPending ? "Deleting..." : "Delete product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
