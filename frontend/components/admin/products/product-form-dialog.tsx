"use client";

import { useEffect, useMemo, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { categoriesQueryOptions } from "@/lib/query/catalog";
import { invalidateCatalog } from "@/lib/query/invalidate";
import { cn } from "@/lib/utils";
import { imageError, productFormSchema, type ProductFormValues } from "@/schemas/product";
import type { Product } from "@/types/product";

interface ProductFormDialogProps {
  /** Omit to create a product. */
  product?: Product;
  onClose: () => void;
}

/** Laravel field name -> form field name. */
const FIELD_MAP: Record<string, keyof ProductFormValues> = {
  name: "name",
  description: "description",
  price: "price",
  stock_quantity: "stock_quantity",
  category_id: "category_id",
  image_url: "image",
};

export function ProductFormDialog({ product, onClose }: ProductFormDialogProps) {
  const isEdit = product !== undefined;
  const queryClient = useQueryClient();
  const categories = useQuery(categoriesQueryOptions());
  const fileInput = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    control,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product ? String(product.price) : "",
      stock_quantity: product ? String(product.stock_quantity) : "0",
      category_id: product?.category_id ? String(product.category_id) : "",
      image: null,
    },
  });

  const image = useWatch({ control, name: "image" });
  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function pickFile(file: File | undefined) {
    if (!file) return;

    const problem = imageError(file);

    if (problem) {
      setValue("image", null);
      setError("image", { type: "validate", message: problem });

      if (fileInput.current) fileInput.current.value = "";
      return;
    }

    clearErrors("image");
    setValue("image", file, { shouldValidate: true });
  }

  function clearFile() {
    setValue("image", null);
    clearErrors("image");

    if (fileInput.current) fileInput.current.value = "";
  }

  const save = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const categoryId = values.category_id === "" ? null : Number(values.category_id);

      if (!isEdit) {
        const body = new FormData();
        body.append("name", values.name.trim());
        if (values.description.trim()) body.append("description", values.description.trim());
        body.append("price", values.price);
        body.append("stock_quantity", values.stock_quantity);
        if (categoryId !== null) body.append("category_id", String(categoryId));
        if (values.image) body.append("image_url", values.image);

        return api("products", { method: "POST", body });
      }

      if (values.image) {
        // PHP cannot read a multipart PUT: send a POST with _method=PUT.
        const body = new FormData();
        body.append("_method", "PUT");
        body.append("name", values.name.trim());
        body.append("description", values.description.trim());
        body.append("price", values.price);
        body.append("stock_quantity", values.stock_quantity);
        body.append("category_id", categoryId === null ? "" : String(categoryId));
        body.append("image_url", values.image);

        return api(`products/${product.id}`, { method: "POST", body });
      }

      // No new image: a plain JSON PATCH is enough.
      return api(`products/${product.id}`, {
        method: "PATCH",
        body: {
          name: values.name.trim(),
          description: values.description.trim() === "" ? null : values.description.trim(),
          price: Number(values.price),
          stock_quantity: Number(values.stock_quantity),
          category_id: categoryId,
        },
      });
    },
    onSuccess: async () => {
      await invalidateCatalog(queryClient);
      toast.success(isEdit ? "Product updated." : "Product created.");
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fieldErrors) {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          const name = FIELD_MAP[field];

          if (name && messages[0]) setError(name, { type: "server", message: messages[0] });
        }
        return;
      }

      toast.error(errorMessage(error, "Could not save the product."));
    },
  });

  const shownImage = preview ?? product?.image_url ?? null;

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-xl">{isEdit ? "Edit product" : "Add product"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update details, price, stock or the photo." : "Create a product for the POS catalog."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => save.mutate(values))} className="space-y-4" noValidate>
          <div className="flex items-start gap-4">
            <div className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400">
              {shownImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shownImage} alt="Product preview" className="size-full object-cover" />
              ) : (
                <ImagePlus className="size-8" aria-hidden />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="product-image" className="font-semibold">
                Photo
              </Label>
              <input
                ref={fileInput}
                id="product-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => pickFile(event.target.files?.[0])}
                className="block w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border-2 file:border-slate-300 file:bg-white file:px-4 file:font-semibold"
              />
              <p className="text-xs text-slate-600">JPG, PNG or WebP, up to 2 MB.</p>
              {image ? (
                <button
                  type="button"
                  onClick={clearFile}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-700 underline"
                >
                  <X className="size-3" aria-hidden /> Remove selected photo
                </button>
              ) : null}
              <FieldError message={errors.image?.message} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-name" className="font-semibold">
              Name
            </Label>
            <Input id="product-name" className={inputClass} aria-invalid={!!errors.name} {...register("name")} />
            <FieldError message={errors.name?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-description" className="font-semibold">
              Description <span className="font-normal text-slate-600">(optional)</span>
            </Label>
            <Textarea
              id="product-description"
              rows={3}
              className="border-2 border-slate-300 bg-white text-base focus-visible:border-[#0096c7] focus-visible:ring-2 focus-visible:ring-[#4cc9f0]/40"
              {...register("description")}
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="product-price" className="font-semibold">
                Price (USD)
              </Label>
              <Input
                id="product-price"
                inputMode="decimal"
                placeholder="0.00"
                className={cn(inputClass, "tabular-nums")}
                aria-invalid={!!errors.price}
                {...register("price")}
              />
              <FieldError message={errors.price?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-stock" className="font-semibold">
                Stock quantity
              </Label>
              <Input
                id="product-stock"
                inputMode="numeric"
                className={cn(inputClass, "tabular-nums")}
                aria-invalid={!!errors.stock_quantity}
                {...register("stock_quantity")}
              />
              <FieldError message={errors.stock_quantity?.message} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-category" className="font-semibold">
              Category
            </Label>
            <select id="product-category" className={cn(selectClass, "w-full")} {...register("category_id")}>
              <option value="">No category</option>
              {(categories.data ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <FieldError message={errors.category_id?.message} />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={onClose}
              className="h-11 border-2 border-slate-300 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={save.isPending}
              className="h-11 bg-[#0d253f] px-6 font-semibold text-white hover:bg-[#16385c]"
            >
              {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {save.isPending ? "Saving..." : isEdit ? "Save changes" : "Create product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
