"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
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
import { Card, ErrorBox, FieldError, accentButton, inputClass } from "@/components/admin/common";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { lowStockQueryOptions } from "@/lib/query/admin";
import { invalidateCatalog } from "@/lib/query/invalidate";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

function RestockDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("10");
  const [error, setError] = useState<string | null>(null);

  const restock = useMutation({
    mutationFn: (add: number) =>
      api("products/" + product.id, {
        method: "PATCH",
        body: { stock_quantity: product.stock_quantity + add },
      }),
    onSuccess: async () => {
      await invalidateCatalog(queryClient);
      toast.success(`${product.name} restocked.`);
      onClose();
    },
    onError: (err) => setError(errorMessage(err, "Could not update the stock.")),
  });

  function submit() {
    const add = Number(amount);

    if (!/^\d+$/.test(amount) || add < 1 || add > 100000) {
      setError("Enter a whole number between 1 and 100000.");
      return;
    }

    setError(null);
    restock.mutate(add);
  }

  const add = /^\d+$/.test(amount) ? Number(amount) : 0;

  return (
    <Dialog open onOpenChange={(open) => !open && !restock.isPending && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Restock {product.name}</DialogTitle>
          <DialogDescription>Current stock: {product.stock_quantity} units.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor="restock-amount" className="text-sm font-semibold text-slate-900">
            Units to add
          </label>
          <Input
            id="restock-amount"
            inputMode="numeric"
            value={amount}
            autoFocus
            onChange={(event) => setAmount(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && submit()}
            className={inputClass}
          />
          <FieldError message={error ?? undefined} />
          <p className="text-sm tabular-nums text-slate-700">
            New stock: <strong>{product.stock_quantity + add}</strong>
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} className="h-11 border-2 border-slate-300">
            Cancel
          </Button>
          <Button
            type="button"
            disabled={restock.isPending}
            onClick={submit}
            className={accentButton}
          >
            {restock.isPending ? "Saving..." : "Restock"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LowStockTable() {
  const query = useQuery(lowStockQueryOptions());
  const [restocking, setRestocking] = useState<Product | null>(null);

  return (
    <Card
      title="Low stock alerts"
      action={
        <Link href="/admin/products?low_stock=1" className="text-sm font-semibold text-[#0096c7] underline">
          View all in Products
        </Link>
      }
    >
      {query.isError ? (
        <ErrorBox error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading low stock products">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-24 shrink-0" />
              <Skeleton className="h-5 w-20 shrink-0 rounded-md" />
              <Skeleton className="h-10 w-24 shrink-0 rounded-lg" />
            </div>
          ))}
        </div>
      ) : query.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-600">All products are well stocked.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-120 text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3 text-right">Stock</th>
                <th className="py-2 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {query.data.map((product) => (
                <tr key={product.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{product.name}</td>
                  <td className="py-2.5 pr-3 text-slate-700">{product.category?.name ?? "-"}</td>
                  <td className="py-2.5 pr-3 text-right">
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 text-xs font-bold tabular-nums",
                        product.stock_quantity === 0 ? "bg-[#d90429]/15 text-[#a3001f]" : "bg-[#ffd166] text-[#3d2c00]",
                      )}
                    >
                      {product.stock_quantity === 0 ? "Out of stock" : `${product.stock_quantity} left`}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRestocking(product)}
                      className="h-10 border-2 border-slate-300 font-semibold"
                    >
                      <PackagePlus className="size-4" aria-hidden /> Restock
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {restocking ? <RestockDialog product={restocking} onClose={() => setRestocking(null)} /> : null}
    </Card>
  );
}
